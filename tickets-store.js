const fs = require('fs');
const path = require('path');
const os = require('os');

const TICKETS_FILE = path.join(os.homedir(), 'dar-alhikma-tickets.json');
if (!fs.existsSync(TICKETS_FILE)) fs.writeFileSync(TICKETS_FILE, '[]', 'utf8');

function getTickets() {
  try { return JSON.parse(fs.readFileSync(TICKETS_FILE, 'utf8')); } catch (e) { return []; }
}

function addTicket(labName, pcName, studentName, issue) {
  const list = getTickets();
  list.unshift({
    id: Date.now(),
    timestamp: new Date().toLocaleString('ar-SA'),
    labName,
    pcName,
    studentName,
    issue,
    status: 'قيد الإصلاح'
  });
  fs.writeFileSync(TICKETS_FILE, JSON.stringify(list, null, 2), 'utf8');
  return list[0];
}

function resolveTicket(id) {
  const list = getTickets();
  const item = list.find(t => t.id === Number(id));
  if (item) item.status = 'تم الإصلاح ✅';
  fs.writeFileSync(TICKETS_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function clearTickets() {
  fs.writeFileSync(TICKETS_FILE, '[]', 'utf8');
}

module.exports = { getTickets, addTicket, resolveTicket, clearTickets };
