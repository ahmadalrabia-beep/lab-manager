const express = require('express'), http = require('http'), WebSocket = require('ws'), path = require('path');
const store = require('./storage-manager'), usbNet = require('./usb-network'), auth = require('./auth-verifier');
const directBio = require('./direct-bio-sync'), fileDist = require('./file-distributor');
const submissions = require('./student-submissions'), seating = require('./seating-store'), tickets = require('./tickets-store');
const { setupWebSocket } = require('./ws-handler');

const app = express(), server = http.createServer(app), wss = new WebSocket.Server({ server });
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json({ limit: '50mb' }));

let serverConfig = { labName: 'المعمل الأول', teacherName: 'معلم الحاسب', openAccessMode: false, visitorExamMode: false, visitorExamUrl: '' };
let teacherSocket = null;
const students = new Map();

function pushRoster() {
  const safe = store.getSafeRoster();
  students.forEach(s => s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ type: 'update_roster', roster: safe })));
}

app.get('/api/server-info', (req, res) => res.json({ ip: usbNet.getLocalIP(), port: 3000, ...serverConfig, studentsCount: store.getRoster().length, visitorsCount: store.getVisitors().length, seatingMap: seating.getSeatingMap() }));
app.post('/api/server-config', (req, res) => {
  Object.assign(serverConfig, req.body);
  students.forEach(st => {
    if (st.ws.readyState === WebSocket.OPEN) {
      st.ws.send(JSON.stringify({ type: 'teacher_info_update', ...serverConfig }));
      if (typeof req.body.openAccessMode === 'boolean') st.ws.send(JSON.stringify({ action: req.body.openAccessMode ? 'unlock' : 'wipe_session' }));
      if (typeof req.body.visitorExamMode === 'boolean') st.ws.send(JSON.stringify({ action: 'wipe_session' }));
    }
  });
  res.json({ success: true });
});

app.post('/api/sync-biometrics', async (req, res) => res.json(await directBio.syncDirectBiometrics(() => pushRoster())));
app.get('/api/bio-logs-preview', async (req, res) => res.json(await directBio.previewDeviceLogsCount()));
app.post('/api/bio-logs-clear', async (req, res) => res.json(await directBio.executeClearDeviceLogs()));

app.post('/api/import-noor-roster', (req, res) => {
  if (Array.isArray(req.body.students) && req.body.students.length > 0) {
    store.saveRoster(req.body.students); pushRoster();
    return res.json({ success: true, count: req.body.students.length, message: `تم استيراد ${req.body.students.length} طالب بنجاح!` });
  }
  res.json({ success: false, message: 'لم يتم العثور على بيانات صالحة' });
});
app.get('/api/students-db', (req, res) => res.json(store.getRoster()));
app.get('/api/visitors-db', (req, res) => res.json(store.getVisitors()));
app.post('/api/archive-visitors', (req, res) => { const count = store.archiveAndClearVisitors(); pushRoster(); res.json({ success: true, count }); });
app.post('/api/toggle-student-status', (req, res) => { const list = store.getRoster(), st = list.find(s => s.idNumber === req.body.idNumber); if (st) { st.status = st.status === 'حاضر' ? 'غائب' : 'حاضر'; store.saveRoster(list); pushRoster(); } res.json({ success: true }); });
app.post('/api/verify-student', (req, res) => { const r = auth.verifyStudent(req.body.studentId, req.body.civilId, req.body.deviceId, students, serverConfig.teacherName); if (r.alert && teacherSocket?.readyState === WebSocket.OPEN) teacherSocket.send(JSON.stringify({ type: 'violation_alert', pcName: r.dev?.pcName, labName: r.dev?.labName, studentName: 'تنبيه أمني', url: r.alert })); res.json({ ...r, visitorExamUrl: serverConfig.visitorExamUrl }); });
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

setupWebSocket(wss, students, () => serverConfig, (t) => { teacherSocket = t; }, () => teacherSocket, pushRoster);
setInterval(() => directBio.syncDirectBiometrics(() => pushRoster()), 60000);
server.listen(3000, '0.0.0.0');
