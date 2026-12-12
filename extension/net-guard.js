const BLOCKED_KEYWORDS = [
  'tiktok.com', 'instagram.com', 'snapchat.com', '/reels', '/shorts',
  'poki.com', 'friv.com', 'roblox.com', 'y8.com', 'crazygames.com',
  'chrome://extensions', 'chrome://settings', 'chrome://flags'
];

function checkServerIpForLab(ip, targetLab) {
  return new Promise((resolve) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => { controller.abort(); resolve(null); }, 300);
    fetch(`http://${ip}:3000/api/server-info`, { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(info => {
        if (info && (info.labName === targetLab || info.labName === 'الكل')) {
          chrome.storage.local.set({ teacherName: info.teacherName, activeLabName: info.labName });
          resolve(ip);
        } else resolve(null);
      })
      .catch(() => resolve(null))
      .finally(() => clearTimeout(timeout));
  });
}

async function scanSubnetsForTeacher(config) {
  const candidates = [];
  if (config.lastKnownIp) candidates.push(config.lastKnownIp);
  candidates.push('127.0.0.1');
  const subnets = ['10.5.50.', '10.5.51.', '192.168.8.', '192.168.1.', '192.168.0.', '10.0.0.', '172.16.0.'];
  for (const sub of subnets) {
    for (let i = 1; i <= 254; i++) candidates.push(`${sub}${i}`);
  }
  for (let i = 0; i < candidates.length; i += 25) {
    const batch = candidates.slice(i, i + 25);
    const results = await Promise.all(batch.map(ip => checkServerIpForLab(ip, config.labName || 'المعمل الأول')));
    const foundIp = results.find(ip => ip !== null);
    if (foundIp) return foundIp;
  }
  return null;
}

function isUrlRestricted(url, whitelistEnabled, allowedDomain) {
  const urlLower = url.toLowerCase();
  if (BLOCKED_KEYWORDS.some(word => urlLower.includes(word))) return true;
  if (whitelistEnabled && allowedDomain) {
    try {
      const currentHost = new URL(url).hostname;
      if (!currentHost.includes(allowedDomain)) return true;
    } catch (e) {}
  }
  return false;
}
