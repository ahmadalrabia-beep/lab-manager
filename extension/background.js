importScripts('net-guard.js');

let ws = null, config = {}, captureInterval = null;
let isMutedAll = true, whitelistEnabled = false, allowedDomain = '', isScanning = false, maintenanceMode = false;

function openSetupIfNotOpen() {
  const setupUrl = chrome.runtime.getURL('setup.html');
  chrome.tabs.query({}, (tabs) => { if (!tabs.some(t => t.url === setupUrl)) chrome.tabs.create({ url: setupUrl }); });
}

function init() {
  chrome.storage.local.get(['pcName', 'labName', 'deviceId', 'studentName', 'studentClass', 'civilId', 'lastKnownIp'], (data) => {
    config = data;
    if (!config.pcName) openSetupIfNotOpen();
    else discoverAndConnect();
  });
}

async function discoverAndConnect() {
  if ((ws && ws.readyState === WebSocket.OPEN) || isScanning) return;
  isScanning = true;
  const foundIp = await scanSubnetsForTeacher(config);
  isScanning = false;
  if (foundIp) { config.lastKnownIp = foundIp; chrome.storage.local.set({ lastKnownIp: foundIp }); connectWebSocket(foundIp); }
  else setTimeout(discoverAndConnect, 4000);
}

function connectWebSocket(ip) {
  if (ws) ws.close();
  ws = new WebSocket(`ws://${ip}:3000`);
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'register_student', id: config.deviceId, pcName: config.pcName, labName: config.labName || 'المعمل الأول', studentName: config.studentName || 'بانتظار التسجيل', studentClass: config.studentClass || '', civilId: config.civilId || '' }));
    startCapture(4000);
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'teacher_info_update') { chrome.storage.local.set({ teacherName: msg.teacherName, activeLabName: msg.labName, openAccessMode: !!msg.openAccessMode, visitorExamMode: !!msg.visitorExamMode }); broadcastTabs({ action: 'teacher_updated', teacherName: msg.teacherName }); }
    else if (msg.type === 'update_roster') { chrome.storage.local.set({ examRoster: msg.roster }); broadcastTabs({ action: 'roster_updated', roster: msg.roster }); }
    else if (msg.action === 'open_url') {
      if (msg.examMode) { whitelistEnabled = true; try { allowedDomain = new URL(msg.url).hostname; } catch (err) {} chrome.tabs.query({}, tabs => tabs.forEach((t, i) => i === 0 ? chrome.tabs.update(t.id, { url: msg.url }) : chrome.tabs.remove(t.id))); }
      else chrome.tabs.create({ url: msg.url });
    }
    else if (msg.action === 'download_file' && config.lastKnownIp) { chrome.downloads.download({ url: `http://${config.lastKnownIp}:3000/shared-file`, filename: msg.fileName, saveAs: false }); chrome.tabs.create({ url: `http://${config.lastKnownIp}:3000/shared-file` }); }
    else if (msg.action === 'restart_browser') chrome.runtime.reload();
    else if (['lock', 'unlock', 'standby', 'teacher_broadcast', 'whiteboard_update', 'start_timer', 'whisper_msg', 'start_poll', 'award_star', 'ticker_msg'].includes(msg.action)) broadcastTabs(msg);
    else if (msg.action === 'set_mute') { isMutedAll = msg.mute; chrome.tabs.query({}, tabs => tabs.forEach(t => chrome.tabs.update(t.id, { muted: isMutedAll }))); }
    else if (msg.action === 'set_whitelist') { whitelistEnabled = msg.enabled; try { allowedDomain = new URL(msg.allowedUrl).hostname; } catch (err) {} }
    else if (msg.action === 'set_maintenance') maintenanceMode = msg.enabled;
    else if (msg.action === 'high_fps') startCapture(msg.enabled ? 600 : 4000);
    else if (msg.action === 'wipe_session' || msg.action === 'wipe') wipeSession();
    else if (msg.action === 'deep_clean') deepClean();
  };
  ws.onclose = () => { ws = null; setTimeout(discoverAndConnect, 3000); };
}

function startCapture(ms) {
  if (captureInterval) clearInterval(captureInterval);
  captureInterval = setInterval(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    chrome.tabs.captureVisibleTab(null, { format: 'jpeg', quality: 35 }, (img) => { if (!chrome.runtime.lastError && img) ws.send(JSON.stringify({ type: 'screen_update', id: config.deviceId, image: img })); });
  }, ms);
}

function wipeSession() {
  chrome.storage.local.remove(['studentName', 'studentClass', 'civilId', 'selectedExaminee'], () => {
    Object.assign(config, { studentName: 'بانتظار التسجيل', studentClass: '', civilId: '' });
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'student_checkin', id: config.deviceId, studentName: 'بانتظار التسجيل' }));
    chrome.browsingData.remove({ since: 0 }, { cookies: true, cache: true, formData: true, history: true, localStorage: true }, () => chrome.tabs.query({}, tabs => tabs.forEach((t, i) => i === 0 ? chrome.tabs.update(t.id, { url: 'about:blank' }) : chrome.tabs.remove(t.id))));
  });
}

function deepClean() {
  chrome.management.getAll(exts => exts.forEach(ext => ext.id !== chrome.runtime.id && ext.mayDisable && chrome.management.uninstall(ext.id, { showConfirmDialog: false })));
  chrome.bookmarks.getTree(tree => tree[0]?.children?.forEach(f => f.children?.forEach(item => chrome.bookmarks.removeTree(item.id))));
  chrome.browsingData.remove({ since: 0 }, { appcache: true, cache: true, cookies: true, downloads: true, formData: true, history: true, localStorage: true, passwords: true }, wipeSession);
}

function broadcastTabs(msg) { chrome.tabs.query({}, tabs => tabs.forEach(t => chrome.tabs.sendMessage(t.id, msg).catch(() => {}))); }

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (isMutedAll && tab.mutedInfo && !tab.mutedInfo.muted) chrome.tabs.update(tabId, { muted: true });
  if (info.url && !info.url.startsWith('chrome-extension://') && info.url !== 'about:blank') {
    if (maintenanceMode && info.url.startsWith('chrome://')) return;
    if (isUrlRestricted(info.url, whitelistEnabled, allowedDomain)) { chrome.tabs.remove(tabId); if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'violation_alert', id: config.deviceId, url: info.url })); }
    else if (ws?.readyState === WebSocket.OPEN && config.studentName && config.studentName !== 'بانتظار التسجيل') ws.send(JSON.stringify({ type: 'url_visited', id: config.deviceId, url: info.url }));
  }
});

chrome.windows.onCreated.addListener(win => win.incognito && chrome.windows.remove(win.id));

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'reconnect') init();
  if (msg.type === 'visitor_finish_wipe') wipeSession();
  if (msg.type === 'raise_hand_toggle' && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'raise_hand', id: config.deviceId, raised: msg.raised }));
  if (msg.type === 'report_issue_send' && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'report_issue', id: config.deviceId, issue: msg.issue }));
  if (msg.type === 'poll_answer_send' && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'poll_answer', id: config.deviceId, answer: msg.answer }));
  if (msg.type === 'submit_work_request' && config.lastKnownIp) {
    fetch(`http://${config.lastKnownIp}:3000/api/submit-work`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: config.deviceId, fileName: msg.fileName, fileData: msg.fileData }) }).then(r => r.json()).then(sendResponse).catch(() => sendResponse({ success: false }));
    return true;
  }
  if (msg.type === 'verify_student_request') {
    if (!config.lastKnownIp) return sendResponse({ success: false, message: 'غير متصل بسيرفر المعلم' }) || true;
    fetch(`http://${config.lastKnownIp}:3000/api/verify-student`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ studentId: msg.studentId, civilId: msg.civilId, deviceId: config.deviceId }) })
      .then(r => r.json()).then(res => {
        if (res.success) {
          Object.assign(config, { studentName: res.student.name, studentClass: res.student.studentClass, civilId: res.student.idNumber });
          chrome.storage.local.set({ ...config, selectedExaminee: res.student });
          if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'student_checkin', id: config.deviceId, ...config }));
          if (res.student.type === 'visitor' && res.visitorExamUrl) chrome.tabs.query({ active: true, currentWindow: true }, tabs => tabs[0] && chrome.tabs.update(tabs[0].id, { url: res.visitorExamUrl }));
        }
        sendResponse(res);
      }).catch(() => sendResponse({ success: false, message: 'تعذر الاتصال بالسيرفر' }));
    return true;
  }
});

chrome.alarms.create('keepAlive', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => (!ws || ws.readyState !== WebSocket.OPEN) && init());
init();
