const fs = require('fs');
const path = require('path');
const os = require('os');

const LOGS_FILE = path.join(os.homedir(), 'dar-alhikma-lab-logs.json');
const ROSTER_FILE = path.join(os.homedir(), 'dar-alhikma-students-db.json');

if (!fs.existsSync(LOGS_FILE)) fs.writeFileSync(LOGS_FILE, '[]', 'utf8');
if (!fs.existsSync(ROSTER_FILE)) fs.writeFileSync(ROSTER_FILE, '[]', 'utf8');

function getLogs() {
  try { return JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8')); } catch (e) { return []; }
}

function clearLogs() {
  fs.writeFileSync(LOGS_FILE, '[]', 'utf8');
}

function appendLog(entry) {
  try {
    const logs = getLogs();
    logs.unshift({ timestamp: new Date().toLocaleString('ar-SA'), ...entry });
    if (logs.length > 5000) logs.length = 5000;
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (e) {}
}

function getRoster() {
  try { return JSON.parse(fs.readFileSync(ROSTER_FILE, 'utf8')); } catch (e) { return []; }
}

function saveRoster(roster) {
  fs.writeFileSync(ROSTER_FILE, JSON.stringify(roster, null, 2), 'utf8');
}

function getSafeRoster() {
  return getRoster()
    .filter(s => !s.status || ['حاضر', 'present', '1'].includes(s.status))
    .map(s => ({ id: s.idNumber, name: s.name, studentClass: s.studentClass || 'عام' }));
}

module.exports = { getLogs, clearLogs, appendLog, getRoster, saveRoster, getSafeRoster };
