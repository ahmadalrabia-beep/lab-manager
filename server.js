const express = require('express'), http = require('http'), WebSocket = require('ws'), path = require('path');
const store = require('./storage-manager'), usbNet = require('./usb-network'), auth = require('./auth-verifier');
const alamthal = require('./alamthal-sync'), fileDist = require('./file-distributor');
const submissions = require('./student-submissions'), seating = require('./seating-store'), tickets = require('./tickets-store');

const app = express(), server = http.createServer(app), wss = new WebSocket.Server({ server });
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));

let serverConfig = { labName: 'المعمل الأول', teacherName: 'معلم الحاسب' }, teacherSocket = null, pollResults = {};
const students = new Map();

function pushRosterToAllStudents() { const safe = store.getSafeRoster(); students.forEach(s => s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ type: 'update_roster', roster: safe }))); }
app.get('/api/server-info', (req, res) => res.json({ ip: usbNet.getLocalIP(), port: 3000, ...serverConfig, studentsCount: store.getRoster().length, visitorsCount: store.getVisitors().length, seatingMap: seating.getSeatingMap() }));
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
app.post('/api/distribute-file', (req, res) => { const savedName = fileDist.saveSharedFile(req.body.fileName, req.body.fileData), f = req.body.labFilter || 'الكل'; students.forEach(s => (!f || f === 'الكل' || s.labName === f) && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ action: 'download_file', fileName: savedName }))); res.json({ success: true, fileName: savedName }); });
app.get('/shared-file', (req, res) => { const f = fileDist.getSharedFile(); f ? res.download(f.path, f.name) : res.status(404).send('No file'); });
app.post('/api/submit-work', (req, res) => { const st = students.get(req.body.deviceId); const saved = submissions.saveStudentWork(st?.studentClass, st?.studentName, st?.pcName, req.body.fileName, req.body.fileData); if (teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'work_submitted', studentName: st?.studentName || req.body.deviceId, fileName: saved.file })); res.json({ success: true }); });
app.post('/api/seating', (req, res) => res.json(seating.saveSeatingPosition(req.body.deviceId, req.body.x, req.body.y)));
app.get('/api/device-health', (req, res) => res.json(seating.getDeviceHealth()));
app.get('/api/tickets', (req, res) => res.json(tickets.getTickets()));
app.post('/api/tickets/resolve', (req, res) => { tickets.resolveTicket(req.body.id); res.json({ success: true }); });
app.delete('/api/tickets', (req, res) => { tickets.clearTickets(); res.json({ success: true }); });

function broadcastList() {
  if (!teacherSocket || teacherSocket.readyState !== WebSocket.OPEN) return;
  const list = Array.from(students.entries()).map(([id, s]) => ({ id, pcName: s.pcName, labName: s.labName, studentName: s.studentName, studentClass: s.studentClass, handRaised: !!s.handRaised, hasIssue: !!s.hasIssue, loginTime: s.loginTime || '-' }));
  teacherSocket.send(JSON.stringify({ type: 'student_list', list }));
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    try {
      const d = JSON.parse(raw);
      if (d.type === 'register_teacher') { teacherSocket = ws; broadcastList(); }
      else if (d.type === 'register_student') { students.set(d.id, { ws, pcName: d.pcName, labName: d.labName || 'المعمل الأول', studentName: d.studentName || 'بانتظار التسجيل', studentClass: d.studentClass || '', civilId: d.civilId || '', handRaised: false, hasIssue: false, loginTime: '-' }); seating.updateDeviceHealth(d.pcName, d.labName || 'المعمل الأول', 'متصل'); ws.send(JSON.stringify({ type: 'teacher_info_update', ...serverConfig })); ws.send(JSON.stringify({ type: 'update_roster', roster: store.getSafeRoster() })); broadcastList(); }
      else if (d.type === 'student_checkin' && students.has(d.id)) { const st = students.get(d.id); const now = d.studentName !== 'بانتظار التسجيل' ? new Date().toLocaleTimeString('ar-SA') : '-'; Object.assign(st, { studentName: d.studentName, studentClass: d.studentClass || '', civilId: d.civilId || '', loginTime: now }); broadcastList(); if (d.studentName !== 'بانتظار التسجيل') store.appendLog({ event: '✅ دخول مؤكد', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: '-' }); }
      else if (d.type === 'report_issue' && students.has(d.id)) { const st = students.get(d.id); st.hasIssue = true; tickets.addTicket(st.labName, st.pcName, st.studentName, d.issue); broadcastList(); if (teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'issue_alert', pcName: st.pcName, labName: st.labName, studentName: st.studentName, issue: d.issue })); }
      else if (d.type === 'raise_hand' && students.has(d.id)) { const st = students.get(d.id); st.handRaised = d.raised; broadcastList(); if (d.raised && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'hand_alert', pcName: st.pcName, labName: st.labName, studentName: st.studentName })); }
      else if (d.type === 'poll_answer' && students.has(d.id)) { pollResults[d.answer] = (pollResults[d.answer] || 0) + 1; if (teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'poll_update', results: pollResults })); }
      else if (d.type === 'url_visited' && students.has(d.id)) { const st = students.get(d.id); store.appendLog({ event: 'زيارة موقع', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: d.url }); }
      else if (d.type === 'screen_update' && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'student_screen', id: d.id, image: d.image }));
      else if (d.type === 'violation_alert' && students.has(d.id)) { const st = students.get(d.id); store.appendLog({ event: '⚠️ موقع محظور', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: serverConfig.teacherName, url: d.url }); if (teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'violation_alert', pcName: st.pcName, labName: st.labName, studentName: `${st.studentName} (${st.studentClass})`, url: d.url })); }
      else if (d.type === 'upload_visitors') { store.saveVisitors(d.visitors); pushRosterToAllStudents(); }
      else if (d.type === 'teacher_command') {
        if (d.command.action === 'start_poll') pollResults = {};
        if (d.target === 'all') students.forEach(s => (!d.labFilter || d.labFilter === 'الكل' || s.labName === d.labFilter) && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify(d.command)));
        else if (students.has(d.target)) students.get(d.target).ws.send(JSON.stringify(d.command));
      }
    } catch (e) {}
  });
  ws.on('close', () => { if (ws === teacherSocket) teacherSocket = null; else { for (const [id, s] of students.entries()) if (s.ws === ws) { seating.updateDeviceHealth(s.pcName, s.labName, 'غير متصل'); if (s.studentName && s.studentName !== 'بانتظار التسجيل' && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'device_disconnected', pcName: s.pcName, labName: s.labName, studentName: `${s.studentName} (${s.studentClass})` })); students.delete(id); break; } broadcastList(); } });
});

setInterval(() => alamthal.syncWithAlamthal(() => pushRosterToAllStudents()), 60000);
alamthal.syncWithAlamthal(() => pushRosterToAllStudents());
server.listen(3000, '0.0.0.0');
