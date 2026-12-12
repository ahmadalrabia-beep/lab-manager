const fs = require('fs');
const path = require('path');
const os = require('os');
const store = require('./storage-manager');

const STATION_FILE = path.join(os.homedir(), 'AppData', 'Roaming', 'almuthal-desktop', 'station.json');
const DEFAULT_SCHOOL_CFG = {
  server: 'https://alamthal.org',
  localOffice: 'http://Office-Desktop:8095',
  school: 1,
  token: 'agt_XNGcP4HuxgBmAQN16ZYOcwMnGtRQxqwv'
};

function readStationConfig() {
  try {
    if (fs.existsSync(STATION_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATION_FILE, 'utf8'));
      return { ...DEFAULT_SCHOOL_CFG, ...parsed };
    }
  } catch (e) {}
  return DEFAULT_SCHOOL_CFG;
}

async function fetchJsonSafe(url, headers = {}) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;
}

async function syncWithAlamthal(onUpdatedCallback) {
  const cfg = readStationConfig();
  const headers = { 'Authorization': `Bearer ${cfg.token}`, 'x-agent-token': cfg.token, 'Accept': 'application/json' };
  const cloudBase = cfg.server || 'https://alamthal.org';
  const query = `?school=${cfg.school || 1}&token=${cfg.token}`;

  const snap = await fetchJsonSafe(`${cloudBase}/api/bio/agent/snapshot${query}`, headers)
            || await fetchJsonSafe(`${cfg.localOffice}/api/bio/agent/snapshot${query}`, headers);
  const rawUsers = snap?.students || snap?.users || [];
  if (!rawUsers.length) return { success: false, message: 'تعذر جلب قائمة الطلاب من الأمثل — تأكد من اتصال الجهاز بالإنترنت أو بجهاز المكتب' };

  const punchesData = await fetchJsonSafe(`${cloudBase}/api/bio/agent/punches${query}`, headers)
                   || await fetchJsonSafe(`${cloudBase}/api/hudhori/moves${query}`, headers);
  const rawPunches = Array.isArray(punchesData) ? punchesData : (punchesData?.punches || punchesData?.moves || punchesData?.data || []);
  const presentIds = new Set(rawPunches.map(p => String(p.national_id || p.civil_id || p.user_id || p.student_id || p.id || '').trim()));

  const mappedRoster = rawUsers.map(u => {
    const civilId = String(u.id || u.national_id || u.civil_id || '').trim();
    const isPresent = presentIds.size === 0 ? true : presentIds.has(civilId);
    const fullClass = [u.grade?.trim(), u.cls ? `شعبة ${String(u.cls).trim()}` : ''].filter(Boolean).join(' - ') || 'عام';
    return { name: (u.name || u.full_name || 'طالب').trim(), studentClass: fullClass, idNumber: civilId, status: isPresent ? 'حاضر' : 'غائب', password: '' };
  }).filter(s => s.idNumber);

  if (mappedRoster.length > 0) {
    store.saveRoster(mappedRoster);
    if (onUpdatedCallback) onUpdatedCallback(mappedRoster.length);
    return { success: true, count: mappedRoster.length, message: `تمت مزامنة ${mappedRoster.length} طالب بشعبهم وصفوفهم بنجاح!` };
  }
  return { success: false, message: 'لم يتم العثور على بيانات صالحة' };
}

module.exports = { syncWithAlamthal };
