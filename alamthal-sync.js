const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const store = require('./storage-manager');

const STATION_FILE = path.join(os.homedir(), 'AppData', 'Roaming', 'almuthal-desktop', 'station.json');
const DEFAULT_SCHOOL_CFG = {
  server: 'https://alamthal.org',
  school: 1,
  token: 'agt_XNGcP4HuxgBmAQN16ZYOcwMnGtRQxqwv'
};

function readStationConfig() {
  try {
    if (fs.existsSync(STATION_FILE)) return { ...DEFAULT_SCHOOL_CFG, ...JSON.parse(fs.readFileSync(STATION_FILE, 'utf8')) };
  } catch (e) {}
  return DEFAULT_SCHOOL_CFG;
}

function fetchHttpsJson(urlStr, headers = {}) {
  return new Promise((resolve) => {
    try {
      const req = https.get(urlStr, { headers, rejectUnauthorized: false, timeout: 6000 }, (res) => {
        if (res.statusCode !== 200) return resolve(null);
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => { try { resolve(JSON.parse(raw)); } catch (e) { resolve(null); } });
      });
      req.on('error', () => resolve(null));
      req.on('timeout', () => { req.destroy(); resolve(null); });
    } catch (e) { resolve(null); }
  });
}

async function syncFromLocalOfficeNode() {
  for (let i = 1; i <= 254; i++) {
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), 150);
      const res = await fetch(`http://10.5.50.${i}:3000/api/students-db`, { signal: ctrl.signal });
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) return list;
      }
    } catch (e) {}
  }
  return null;
}

async function syncWithAlamthal(onUpdatedCallback) {
  const cfg = readStationConfig();
  const headers = { 'Authorization': `Bearer ${cfg.token}`, 'x-agent-token': cfg.token, 'Accept': 'application/json' };
  const query = `?school=${cfg.school || 1}&token=${cfg.token}`;

  const snap = await fetchHttpsJson(`${cfg.server}/api/bio/agent/snapshot${query}`, headers);
  const rawUsers = snap?.students || snap?.users || [];
  let mappedRoster = rawUsers.map(u => ({
    name: (u.name || u.full_name || 'طالب').trim(),
    studentClass: [u.grade?.trim(), u.cls ? `شعبة ${String(u.cls).trim()}` : ''].filter(Boolean).join(' - ') || 'عام',
    idNumber: String(u.id || u.national_id || u.civil_id || '').trim(),
    status: 'حاضر',
    password: ''
  })).filter(s => s.idNumber);

  if (!mappedRoster.length) {
    const officeList = await syncFromLocalOfficeNode();
    if (officeList) mappedRoster = officeList;
  }

  if (mappedRoster.length > 0) {
    store.saveRoster(mappedRoster);
    if (onUpdatedCallback) onUpdatedCallback(mappedRoster.length);
    return { success: true, count: mappedRoster.length, message: `تمت مزامنة ${mappedRoster.length} طالب بنجاح!` };
  }
  return { success: false, message: 'تعذر جلب القائمة — تأكد من تشغيل البرنامج على جهاز المكتب' };
}

module.exports = { syncWithAlamthal };
