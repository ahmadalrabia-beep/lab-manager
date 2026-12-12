const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const os = require('os');
const fs = require('fs');
const { exec } = require('child_process');
const AdmZip = require('adm-zip');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const LOGS_FILE = path.join(os.homedir(), 'dar-alhikma-lab-logs.json');
if (!fs.existsSync(LOGS_FILE)) {
  fs.writeFileSync(LOGS_FILE, JSON.stringify([]), 'utf8');
}

function appendLog(entry) {
  try {
    const logs = JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8'));
    logs.unshift({
      timestamp: new Date().toLocaleString('ar-SA'),
      ...entry
    });
    if (logs.length > 5000) logs.length = 5000;
    fs.writeFileSync(LOGS_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (e) {}
}

let serverConfig = {
  labName: 'المعمل الأول',
  teacherName: 'معلم الحاسب'
};

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

app.get('/api/server-info', (req, res) => {
  res.json({
    ip: getLocalIP(),
    port: 3000,
    labName: serverConfig.labName,
    teacherName: serverConfig.teacherName
  });
});

app.post('/api/server-config', (req, res) => {
  if (req.body.labName) serverConfig.labName = req.body.labName;
  if (req.body.teacherName) serverConfig.teacherName = req.body.teacherName;
  students.forEach((st) => {
    if (st.ws.readyState === WebSocket.OPEN) {
      st.ws.send(JSON.stringify({
        type: 'teacher_info_update',
        labName: serverConfig.labName,
        teacherName: serverConfig.teacherName
      }));
    }
  });
  res.json({ success: true, config: serverConfig });
});

app.get('/api/logs', (req, res) => {
  try {
    const logs = JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8'));
    res.json(logs);
  } catch (e) {
    res.json([]);
  }
});

app.delete('/api/logs', (req, res) => {
  fs.writeFileSync(LOGS_FILE, JSON.stringify([]), 'utf8');
  res.json({ success: true });
});

app.get('/api/usb-drives', (req, res) => {
  exec('powershell -Command "Get-WmiObject Win32_LogicalDisk | Where-Object { $_.DriveType -eq 2 } | Select-Object -ExpandProperty DeviceID"', (err, stdout) => {
    if (err || !stdout) return res.json({ drives: [] });
    const drives = stdout.trim().split(/\r?\n/).map(d => d.trim()).filter(Boolean);
    res.json({ drives });
  });
});

app.post('/api/prepare-usb', (req, res) => {
  const { drive, format } = req.body;
  if (!drive) return res.status(400).json({ success: false, message: 'لم يتم تحديد الفلاشة' });

  const extSource = path.join(__dirname, 'extension').replace('app.asar', 'app.asar.unpacked');
  const targetDir = path.join(`${drive}\\`, 'extension');

  const doCopy = () => {
    try {
      copyDirRecursive(extSource, targetDir);
      res.json({ success: true, message: `تم نسخ ملفات الإضافة بنجاح إلى الفلاشة (${drive}\\extension)` });
    } catch (e) {
      res.status(500).json({ success: false, message: 'فشل النسخ: ' + e.message });
    }
  };

  if (format) {
    exec(`cmd /c format ${drive} /FS:FAT32 /Q /Y`, (err) => {
      if (err) return res.status(500).json({ success: false, message: 'فشلت تهيئة الفلاشة، تأكد أنها غير مستخدمة' });
      doCopy();
    });
  } else {
    doCopy();
  }
});

let teacherSocket = null;
const students = new Map();
let examRoster = [];

wss.on('connection', (ws) => {
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);

      if (data.type === 'register_teacher') {
        teacherSocket = ws;
        broadcastStudentList();
      } 
      else if (data.type === 'register_student') {
        students.set(data.id, { 
          ws, 
          pcName: data.pcName || data.id,
          labName: data.labName || 'المعمل الأول',
          studentName: data.studentName || 'بانتظار التسجيل',
          studentClass: data.studentClass || '',
          screen: '' 
        });
        ws.send(JSON.stringify({
          type: 'teacher_info_update',
          labName: serverConfig.labName,
          teacherName: serverConfig.teacherName
        }));
        broadcastStudentList();
        if (examRoster.length > 0) {
          ws.send(JSON.stringify({ type: 'update_roster', roster: examRoster }));
        }
      }
      else if (data.type === 'student_checkin') {
        if (students.has(data.id)) {
          const st = students.get(data.id);
          st.studentName = data.studentName;
          st.studentClass = data.studentClass || '';
          broadcastStudentList();
          if (data.studentName !== 'بانتظار التسجيل') {
            appendLog({
              event: 'تسجيل دخول طالب',
              labName: st.labName,
              pcName: st.pcName,
              studentName: st.studentName,
              studentClass: st.studentClass,
              teacherName: serverConfig.teacherName,
              url: '-'
            });
          }
        }
      }
      else if (data.type === 'url_visited') {
        if (students.has(data.id)) {
          const st = students.get(data.id);
          appendLog({
            event: 'زيارة موقع',
            labName: st.labName,
            pcName: st.pcName,
            studentName: st.studentName,
            studentClass: st.studentClass,
            teacherName: serverConfig.teacherName,
            url: data.url
          });
        }
      }
      else if (data.type === 'screen_update') {
        if (students.has(data.id)) {
          students.get(data.id).screen = data.image;
          if (teacherSocket && teacherSocket.readyState === WebSocket.OPEN) {
            teacherSocket.send(JSON.stringify({
              type: 'student_screen',
              id: data.id,
              image: data.image
            }));
          }
        }
      }
      else if (data.type === 'violation_alert') {
        if (students.has(data.id)) {
          const st = students.get(data.id);
          appendLog({
            event: '⚠️ محاولة دخول موقع محظور',
            labName: st.labName,
            pcName: st.pcName,
            studentName: st.studentName,
            studentClass: st.studentClass,
            teacherName: serverConfig.teacherName,
            url: data.url
          });
          if (teacherSocket && teacherSocket.readyState === WebSocket.OPEN) {
            teacherSocket.send(JSON.stringify({
              type: 'violation_alert',
              pcName: st.pcName,
              labName: st.labName,
              studentName: `${st.studentName} (${st.studentClass})`,
              url: data.url
            }));
          }
        }
      }
      else if (data.type === 'upload_roster') {
        examRoster = data.roster;
        students.forEach((student) => {
          if (student.ws.readyState === WebSocket.OPEN) {
            student.ws.send(JSON.stringify({ type: 'update_roster', roster: examRoster }));
          }
        });
      }
      else if (data.type === 'teacher_command') {
        if (data.target === 'all') {
          students.forEach((student) => {
            if (!data.labFilter || data.labFilter === 'all' || student.labName === data.labFilter) {
              if (student.ws.readyState === WebSocket.OPEN) {
                student.ws.send(JSON.stringify(data.command));
              }
            }
          });
        } else if (students.has(data.target)) {
          const student = students.get(data.target);
          if (student.ws.readyState === WebSocket.OPEN) {
            student.ws.send(JSON.stringify(data.command));
          }
        }
      }
    } catch (err) {
      console.error('Error:', err);
    }
  });

  ws.on('close', () => {
    if (ws === teacherSocket) {
      teacherSocket = null;
    } else {
      for (const [id, student] of students.entries()) {
        if (student.ws === ws) {
          students.delete(id);
          break;
        }
      }
      broadcastStudentList();
    }
  });
});

function broadcastStudentList() {
  if (teacherSocket && teacherSocket.readyState === WebSocket.OPEN) {
    const list = Array.from(students.entries()).map(([id, info]) => ({
      id,
      pcName: info.pcName,
      labName: info.labName,
      studentName: info.studentName,
      studentClass: info.studentClass
    }));
    teacherSocket.send(JSON.stringify({ type: 'student_list', list }));
  }
}

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Dar Al-Hikma Lab Server running on http://localhost:${PORT}`);
});
