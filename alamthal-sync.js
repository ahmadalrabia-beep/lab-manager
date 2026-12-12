const fs = require('fs');
const path = require('path');
const os = require('os');
const store = require('./storage-manager');

const STATION_FILE = path.join(os.homedir(), 'AppData', 'Roaming', 'almuthal-desktop', 'station.json');

function readStationConfig() {
  try {
    if (fs.existsSync(STATION_FILE)) return JSON.parse(fs.readFileSync(STATION_FILE, 'utf8'));
  } catch (e) {}
  return null;
}

async function fetchJsonSafe(url, headers = {}) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) return await res.json();
  } catch (e) {}
  return null;
}

async function syncWithAlamthal(onUpdatedCallback) {
  const cfg = readStationConfig();
  if (!cfg || !cfg.token) return { success: false, message: 'لم يتم العثور على إعدادات برنامج الأمثل في هذا الجهاز' };

  const headers = { 'Authorization': `Bearer ${cfg.token}`, 'x-agent-token': cfg.token, 'Accept': 'application/json' };
  const localBase = `http://127.0.0.1:${cfg.port || 8095}`;
  const cloudBase = cfg.server || 'https://alamthal.org';
  const query = `?school=${cfg.school || 1}&token=${cfg.token}`;

  const usersData = await fetchJsonSafe(`${localBase}/api/bio/agent/users${query}`, headers)
                 || await fetchJsonSafe(`${cloudBase}/api/bio/agent/users${query}`, headers)
                 || await fetchJsonSafe(`${localBase}/api/bio/agent/snapshot${query}`, headers)
                 || await fetchJsonSafe(`${cloudBase}/api/bio/agent/snapshot${query}`, headers);

  const punchesData = await fetchJsonSafe(`${localBase}/api/bio/agent/punches${query}`, headers)
                   || await fetchJsonSafe(`${cloudBase}/api/bio/agent/punches${query}`, headers)
                   || await fetchJsonSafe(`${cloudBase}/api/hudhori/moves${query}`, headers);

  const rawUsers = Array.isArray(usersData) ? usersData : (usersData?.users || usersData?.students || usersData?.data || []);
  if (!rawUsers.length) return { success: false, message: 'تم الاتصال بالأمثل ولكن قائمة الطلاب فارغة حالياً' };

  const rawPunches = Array.isArray(punchesData) ? punchesData : (punchesData?.punches || punchesData?.moves || punchesData?.data || []);
  const presentIds = new Set(rawPunches.map(p => String(p.national_id || p.civil_id || p.user_id || p.id || '').trim()));

  const mappedRoster = rawUsers.map(u => {
    const civilId = String(u.national_id || u.civil_id || u.identity || u.id_number || u.id || '').trim();
    const isPresent = presentIds.size === 0 ? true : presentIds.has(civilId);
    return {
      name: u.full_name || u.name || u.student_name || 'طالب',
      studentClass: u.class_name || u.grade_class || u.section || u.group || 'عام',
      idNumber: civilId,
      status: isPresent ? 'حاضر' : 'غائب',
      password: u.password || ''
    };
  }).filter(s => s.idNumber);

  if (mappedRoster.length > 0) {
    store.saveRoster(mappedRoster);
    if (onUpdatedCallback) onUpdatedCallback(mappedRoster.length);
    return { success: true, count: mappedRoster.length, message: `تمت مزامنة ${mappedRoster.length} طالب مع نظام الأمثل بنجاح!` };
  }
  return { success: false, message: 'تعذر قراءة أرقام السجل المدني من استجابة الأمثل' };
}

module.exports = { syncWithAlamthal };
