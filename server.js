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
  res.json({ ip: getLocalIP(), port: 3000 });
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

app.get('/download-extension', (req, res) => {
  try {
    const extPath = path.join(__dirname, 'extension').replace('app.asar', 'app.asar.unpacked');
    const zip = new AdmZip();
    zip.addLocalFolder(extPath, 'extension');
    const zipBuffer = zip.toBuffer();

    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="student-extension.zip"',
      'Content-Length': zipBuffer.length
    });
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).send('حدث خطأ أثناء تجهيز الإضافة: ' + err.message);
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
          studentName: data.studentName || 'بانتظار التسجيل',
          screen: '' 
        });
        broadcastStudentList();
        if (examRoster.length > 0) {
          ws.send(JSON.stringify({ type: 'update_roster', roster: examRoster }));
        }
      }
      else if (data.type === 'student_checkin') {
        if (students.has(data.id)) {
          students.get(data.id).studentName = data.studentName;
          broadcastStudentList();
        }
      }
      else if (data.type === 'screen_update') {
        if (students.has(data.id)) {
          students.get(data.id).screen = data.image;
          if (teacherSocket && teacherSocket.readyState === WebSocket.OPEN) {
            teacherSocket.send(JSON.stringify({
              type: 'student_screen',
              id: data.id,
              pcName: students.get(data.id).pcName,
              studentName: students.get(data.id).studentName,
              image: data.image
            }));
          }
        }
      }
      else if (data.type === 'violation_alert') {
        if (teacherSocket && teacherSocket.readyState === WebSocket.OPEN && students.has(data.id)) {
          const st = students.get(data.id);
          teacherSocket.send(JSON.stringify({
            type: 'violation_alert',
            pcName: st.pcName,
            studentName: st.studentName,
            url: data.url
          }));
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
            if (student.ws.readyState === WebSocket.OPEN) {
              student.ws.send(JSON.stringify(data.command));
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
      studentName: info.studentName
    }));
    teacherSocket.send(JSON.stringify({ type: 'student_list', list }));
  }
}

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Lab Server running on http://localhost:${PORT}`);
});
