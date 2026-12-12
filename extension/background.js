let ws = null;
let config = {};
let captureInterval = null;
let isMutedAll = true;
let whitelistEnabled = false;
let allowedDomain = '';
let isScanning = false;

const BLOCKED_KEYWORDS = [
  'tiktok.com', 'instagram.com', 'snapchat.com', '/reels', '/shorts',
  'poki.com', 'friv.com', 'roblox.com', 'y8.com', 'crazygames.com',
  'chrome://extensions', 'chrome://settings', 'chrome://flags'
];

function openSetupIfNotOpen() {
  const setupUrl = chrome.runtime.getURL('setup.html');
  chrome.tabs.query({}, (tabs) => {
    const alreadyOpen = tabs.some(t => t.url === setupUrl);
    if (!alreadyOpen) {
      chrome.tabs.create({ url: setupUrl });
    }
  });
}

function init() {
  chrome.storage.local.get(['pcName', 'labName', 'deviceId', 'studentName', 'studentClass', 'lastKnownIp'], (data) => {
    config = data;
    if (!config.pcName) {
      openSetupIfNotOpen();
    } else {
      discoverAndConnect();
    }
  });
}

async function discoverAndConnect() {
  if (ws && ws.readyState === WebSocket.OPEN) return;
  if (isScanning) return;
  isScanning = true;

  const candidates = [];
  if (config.lastKnownIp) candidates.push(config.lastKnownIp);
  candidates.push('127.0.0.1');

  const subnets = ['192.168.8.', '192.168.1.', '192.168.0.', '10.0.0.', '172.16.0.'];
  for (const sub of subnets) {
    for (let i = 1; i <= 254; i++) {
      candidates.push(`${sub}${i}`);
    }
  }

  for (let i = 0; i < candidates.length; i += 20) {
    if (ws && ws.readyState === WebSocket.OPEN) break;
    const batch = candidates.slice(i, i + 20);
    const results = await Promise.all(batch.map(ip => checkServerIpForLab(ip)));
    const foundIp = results.find(ip => ip !== null);
    if (foundIp) {
      config.lastKnownIp = foundIp;
      chrome.storage.local.set({ lastKnownIp: foundIp });
      connectWebSocket(foundIp);
      break;
    }
  }

  isScanning = false;
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    setTimeout(discoverAndConnect, 4000);
  }
}

function checkServerIpForLab(ip) {
  return new Promise((resolve) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, 300);

    fetch(`http://${ip}:3000/api/server-info`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(info => {
        if (info && (info.labName === config.labName || info.labName === 'الكل')) {
          chrome.storage.local.set({ teacherName: info.teacherName, activeLabName: info.labName });
          resolve(ip);
        } else {
          resolve(null);
        }
      })
      .catch(() => resolve(null))
      .finally(() => clearTimeout(timeout));
  });
}

function connectWebSocket(ip) {
  if (ws) ws.close();
  ws = new WebSocket(`ws://${ip}:3000`);

  ws.onopen = () => {
    ws.send(JSON.stringify({
      type: 'register_student',
      id: config.deviceId,
      pcName: config.pcName,
      labName: config.labName || 'المعمل الأول',
      studentName: config.studentName || 'بانتظار التسجيل',
      studentClass: config.studentClass || ''
    }));
    startScreenCapture(4000);
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);

    if (msg.type === 'teacher_info_update') {
      chrome.storage.local.set({ teacherName: msg.teacherName, activeLabName: msg.labName });
      broadcastToTabs({ action: 'teacher_updated', teacherName: msg.teacherName, labName: msg.labName });
    }
    else if (msg.type === 'update_roster') {
      chrome.storage.local.set({ examRoster: msg.roster });
      broadcastToTabs({ action: 'roster_updated', roster: msg.roster });
    }
    else if (msg.action === 'open_url') {
      if (msg.examMode) {
        whitelistEnabled = true;
        try { allowedDomain = new URL(msg.url).hostname; } catch (e) {}
        chrome.tabs.query({}, (tabs) => {
          tabs.forEach((t, idx) => {
            if (idx === 0) chrome.tabs.update(t.id, { url: msg.url });
            else chrome.tabs.remove(t.id);
          });
        });
      } else {
        chrome.tabs.create({ url: msg.url });
      }
    }
    else if (msg.action === 'lock' || msg.action === 'unlock') {
      broadcastToTabs(msg);
    }
    else if (msg.action === 'set_mute') {
      isMutedAll = msg.mute;
      applyMuteToAllTabs();
    }
    else if (msg.action === 'set_whitelist') {
      whitelistEnabled = msg.enabled;
      try { allowedDomain = new URL(msg.allowedUrl).hostname; } catch (e) {}
    }
    else if (msg.action === 'high_fps') {
      startScreenCapture(msg.enabled ? 600 : 4000);
    }
    else if (msg.action === 'wipe_session' || msg.action === 'wipe') {
      wipeSessionData();
    }
    else if (msg.action === 'deep_clean') {
      deepCleanBrowser();
    }
  };

  ws.onclose = () => {
    ws = null;
    setTimeout(discoverAndConnect, 3000);
  };
}

function startScreenCapture(intervalMs) {
  if (captureInterval) clearInterval(captureInterval);
  captureInterval = setInterval(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 35 }, (dataUrl) => {
      if (chrome.runtime.lastError || !dataUrl) return;
      ws.send(JSON.stringify({
        type: 'screen_update',
        id: config.deviceId,
        image: dataUrl
      }));
    });
  }, intervalMs);
}

function applyMuteToAllTabs() {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      chrome.tabs.update(tab.id, { muted: isMutedAll });
    });
  });
}

function wipeSessionData() {
  chrome.storage.local.remove(['studentName', 'studentClass', 'selectedExaminee'], () => {
    config.studentName = 'بانتظار التسجيل';
    config.studentClass = '';
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'student_checkin',
        id: config.deviceId,
        studentName: 'بانتظار التسجيل',
        studentClass: ''
      }));
    }
    chrome.browsingData.remove({ since: 0 }, {
      cookies: true,
      cache: true,
      formData: true,
      history: true,
      localStorage: true
    }, () => {
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((t, idx) => {
          if (idx === 0) chrome.tabs.update(t.id, { url: 'about:blank' });
          else chrome.tabs.remove(t.id);
        });
      });
    });
  });
}

function deepCleanBrowser() {
  chrome.management.getAll((extensions) => {
    extensions.forEach((ext) => {
      if (ext.id !== chrome.runtime.id && ext.mayDisable) {
        chrome.management.uninstall(ext.id, { showConfirmDialog: false });
      }
    });
  });

  chrome.bookmarks.getTree((tree) => {
    if (tree[0] && tree[0].children) {
      tree[0].children.forEach((folder) => {
        if (folder.children) {
          folder.children.forEach((item) => {
            chrome.bookmarks.removeTree(item.id);
          });
        }
      });
    }
  });

  chrome.browsingData.remove({ since: 0 }, {
    appcache: true,
    cache: true,
    cacheStorage: true,
    cookies: true,
    downloads: true,
    fileSystems: true,
    formData: true,
    history: true,
    indexedDB: true,
    localStorage: true,
    passwords: true,
    serviceWorkers: true,
    webSQL: true
  }, () => {
    wipeSessionData();
  });
}

function broadcastToTabs(message) {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach(tab => {
      chrome.tabs.sendMessage(tab.id, message).catch(() => {});
    });
  });
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (isMutedAll && tab.mutedInfo && !tab.mutedInfo.muted) {
    chrome.tabs.update(tabId, { muted: true });
  }
  if (changeInfo.url) {
    const urlLower = changeInfo.url.toLowerCase();
    if (urlLower.startsWith('chrome-extension://') || urlLower.startsWith('chrome://') || urlLower === 'about:blank') return;

    const isBlocked = BLOCKED_KEYWORDS.some(word => urlLower.includes(word));
    let isOutsideWhitelist = false;
    if (whitelistEnabled && allowedDomain) {
      try {
        const currentHost = new URL(changeInfo.url).hostname;
        if (!currentHost.includes(allowedDomain)) isOutsideWhitelist = true;
      } catch (e) {}
    }

    if (isBlocked || isOutsideWhitelist) {
      chrome.tabs.remove(tabId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          type: 'violation_alert',
          id: config.deviceId,
          url: changeInfo.url
        }));
      }
    } else if (ws && ws.readyState === WebSocket.OPEN && config.studentName && config.studentName !== 'بانتظار التسجيل') {
      ws.send(JSON.stringify({
        type: 'url_visited',
        id: config.deviceId,
        url: changeInfo.url
      }));
    }
  }
});

chrome.windows.onCreated.addListener((win) => {
  if (win.incognito) {
    chrome.windows.remove(win.id);
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === 'reconnect') init();
  if (msg.type === 'student_registered') {
    config.studentName = msg.studentName;
    config.studentClass = msg.studentClass || '';
    chrome.storage.local.set({
      studentName: msg.studentName,
      studentClass: msg.studentClass || '',
      selectedExaminee: msg.examinee || null
    });
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'student_checkin',
        id: config.deviceId,
        studentName: msg.studentName,
        studentClass: msg.studentClass || ''
      }));
    }
  }
});

chrome.alarms.create('keepAlive', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => {
  if (!ws || ws.readyState !== WebSocket.OPEN) init();
});

init();
