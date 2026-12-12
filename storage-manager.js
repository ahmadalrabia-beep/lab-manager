const fs = require('fs');
const path = require('path');
const os = require('os');

const LOGS_FILE = path.join(os.homedir(), 'dar-alhikma-lab-logs.json');
const STUDENTS_FILE = path.join(os.homedir(), 'dar-alhikma-students-db.json');
const VISITORS_FILE = path.join(os.homedir(), 'dar-alhikma-visitors-db.json');

if (!fs.existsSync(LOGS_FILE)) fs.writeFileSync(LOGS_FILE, '[]', 'utf8');
if (!fs.existsSync(STUDENTS_FILE)) fs.writeFileSync(STUDENTS_FILE, '[]', 'utf8');
if (!fs.existsSync(VISITORS_FILE)) fs.writeFileSync(VISITORS_FILE, '[]', 'utf8');

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return []; }
}

function getLogs() { return readJson(LOGS_FILE); }
function clearLogs() { fs.writeFileSync(LOGS_FILE, '[]', 'utf8'); }

function appendLog(entry) {
  try {
    const logs = getLogs();
    logs.unshift({ timestamp: new Date().toLocaleString('ar-SA'), ...entry });
    if (logs.length > 5000) logs.length = 5000;
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (e) {}
}

function getRoster() { return readJson(STUDENTS_FILE); }
function saveRoster(list) { fs.writeFileSync(STUDENTS_FILE, JSON.stringify(list, null, 2), 'utf8'); }

function getVisitors() { return readJson(VISITORS_FILE); }
function saveVisitors(list) { fs.writeFileSync(VISITORS_FILE, JSON.stringify(list, null, 2), 'utf8'); }

function archiveAndClearVisitors() {
  const visitors = getVisitors();
  if (visitors.length > 0) {
    const dateTag = new Date().toISOString().slice(0, 10);
    const archivePath = path.join(os.homedir(), `dar-alhikma-visitors-archive-${dateTag}-${Date.now()}.json`);
    fs.writeFileSync(archivePath, JSON.stringify(visitors, null, 2), 'utf8');
  }
  saveVisitors([]);
  return visitors.length;
}

function getCombinedFullRoster() {
  const students = getRoster().map(s => ({ ...s, type: 'student' }));
  const visitors = getVisitors().map(v => ({ ...v, studentClass: 'اختبار زوار (خارج المدرسة)', status: 'حاضر', type: 'visitor' }));
  return [...students, ...visitors];
}

function getSafeRoster() {
  return getCombinedFullRoster()
    .filter(s => !s.status || ['حاضر', 'present', '1'].includes(s.status))
    .map(s => ({ id: s.idNumber, name: s.name, studentClass: s.studentClass || 'عام' }));
}

module.exports = { getLogs, clearLogs, appendLog, getRoster, saveRoster, getVisitors, saveVisitors, archiveAndClearVisitors, getCombinedFullRoster, getSafeRoster };
