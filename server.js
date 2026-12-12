const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const store = require('./storage-manager');
const usbNet = require('./usb-network');
const auth = require('./auth-verifier');
const alamthal = require('./alamthal-sync');
const fileDist = require('./file-distributor');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));

let serverConfig = { labName: 'المعمل الأول', teacherName: 'معلم الحاسب' };
let teacherSocket = null;
const students = new Map();

function pushRosterToAllStudents() {
  const safe = store.getSafeRoster();
  students.forEach(s => s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ type: 'update_roster', roster: safe })));
}

app.get('/api/server-info', (req, res) => res.json({ ip: usbNet.getLocalIP(), port: 3000, ...serverConfig, studentsCount: store.getRoster().length, visitorsCount: store.getVisitors().length }));
app.post('/api/server-config', (req, res) => { if (req.body.labName) serverConfig.labName = req.body.labName; if (req.body.teacherName) serverConfig.teacherName = req.body.teacherName; students.forEach(st => st.ws.readyState === WebSocket.OPEN && st.ws.send(JSON.stringify({ type: 'teacher_info_update', ...serverConfig }))); res.json({ success: true }); });
app.post('/api/sync-alamthal', async (req, res) => res.json(await alamthal.syncWithAlamthal(() => pushRosterToAllStudents())));
app.get('/api/students-db', (req, res) => res.json(store.getRoster()));
app.get('/api/visitors-db', (req, res) => res.json(store.getVisitors()));
app.post('/api/archive-visitors', (req, res) => { const count = store.archiveAndClearVisitors(); pushRosterToAllStudents(); res.json({ success: true, count }); });
app.post('/api/toggle-student-status', (req, res) => { const list = store.getRoster(), st = list.find(s => s.idNumber === req.body.idNumber); if (st) { st.status = st.status === 'حاضر' ? 'غائب' : 'حاضر'; store.saveRoster(list); pushRosterToAllStudents(); } res.json({ success: true }); });
app.post('/api/verify-student', (req, res) => { const r = auth.verifyStudent(req.body.studentId, req.body.civilId, req.body.deviceId, students, serverConfig.teacherName); if (r.alert && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'violation_alert', pcName: r.dev?.pcName, labName: r.dev?.labName, studentName: 'تنبيه أمني', url: r.alert })); res.json(r); });
app.get('/api/logs', (req, res) => res.json(store.getLogs()));
app.delete('/api/logs', (req, res) => { store.clearLogs(); res.json({ success: true }); });
app.get('/api/usb-drives', (req, res) => usbNet.getUsbDrives(drives => res.json({ drives })));
app.post('/api/prepare-usb', (req, res) => usbNet.prepareUsb(req.body.drive, req.body.format, __dirname, (err, message) => err ? res.status(500).json({ success: false, message: err }) : res.json({ success: true, message })));

app.post('/api/distribute-file', (req, res) => {
  const savedName = fileDist.saveSharedFile(req.body.fileName, req.body.fileData);
  const labFilter = req.body.labFilter || 'الكل';
  students.forEach(s => (!labFilter || labFilter === 'الكل' || s.labName === labFilter) && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ action: 'download_file', fileName: savedName })));
  res.json({ success: true, fileName: savedName });
});
app.get('/shared-file', (req, res) => { const f = fileDist.getSharedFile(); f ? res.download(f.path, f.name) : res.status(404).send('No file'); });

function broadcastList() {
  if (!teacherSocket || teacherSocket.readyState !== WebSocket.OPEN) return;
  const list = Array.from(students.entries()).map(([id, s]) => ({ id, pcName: s.pcName, labName: s.labName, studentName: s.studentName, studentClass: s.studentClass, handRaised: !!s.handRaised }));
  teacherSocket.send(JSON.stringify({ type: 'student_list', list }));
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      const d = JSON.parse(raw);
      if (d.type === 'register_teacher') { teacherSocket = ws; broadcastList(); }
      else if (d.type === 'register_student') { students.set(d.id, { ws, pcName: d.pcName, labName: d.labName || 'المعمل الأول', studentName: d.studentName || 'بانتظار التسجيل', studentClass: d.studentClass || '', civilId: d.civilId || '', handRaised: false }); ws.send(JSON.stringify({ type: 'teacher_info_update', ...serverConfig })); ws.send(JSON.stringify({ type: 'update_roster', roster: store.getSafeRoster() })); broadcastList(); }
      else if (d.type === 'student_checkin' && students.has(d.id)) { const st = students.get(d.id); Object.assign(st, { studentName: d.studentName, studentClass: d.studentClass || '', civilId: d.civilId || '' }); broadcastList(); if (d.studentName !== 'بانتظار التسجيل') store.appendLog({ event: '✅ دخول مؤكد', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: '-' }); }
      else if (d.type === 'raise_hand' && students.has(d.id)) { const st = students.get(d.id); st.handRaised = d.raised; broadcastList(); if (d.raised && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'hand_alert', pcName: st.pcName, labName: st.labName, studentName: st.studentName })); }
      else if (d.type === 'url_visited' && students.has(d.id)) { const st = students.get(d.id); store.appendLog({ event: 'زيارة موقع', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: d.url }); }
      else if (d.type === 'screen_update' && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'student_screen', id: d.id, image: d.image }));
      else if (d.type === 'violation_alert' && students.has(d.id)) { const st = students.get(d.id); store.appendLog({ event: '⚠️ موقع محظور', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: d.url }); if (teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'violation_alert', pcName: st.pcName, labName: st.labName, studentName: `${st.studentName} (${st.studentClass})`, url: d.url })); }
      else if (d.type === 'upload_visitors') { store.saveVisitors(d.visitors); pushRosterToAllStudents(); }
      else if (d.type === 'teacher_command') {
        if (d.target === 'all') students.forEach(s => (!d.labFilter || d.labFilter === 'الكل' || s.labName === d.labFilter) && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify(d.command)));
        else if (students.has(d.target)) students.get(d.target).ws.send(JSON.stringify(d.command));
      }
    } catch (e) {}
  });
  ws.on('close', () => { if (ws === teacherSocket) teacherSocket = null; else { for (const [id, s] of students.entries()) if (s.ws === ws) { if (s.studentName && s.studentName !== 'بانتظار التسجيل' && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'device_disconnected', pcName: s.pcName, labName: s.labName, studentName: `${s.studentName} (${s.studentClass})` })); students.delete(id); break; } broadcastList(); } });
});

setInterval(() => alamthal.syncWithAlamthal(() => pushRosterToAllStudents()), 60000);
alamthal.syncWithAlamthal(() => pushRosterToAllStudents());
server.listen(3000, '0.0.0.0');
