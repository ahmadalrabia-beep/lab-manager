const os = require('os');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return '127.0.0.1';
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    entry.isDirectory() ? copyDirRecursive(s, d) : fs.copyFileSync(s, d);
  }
}

function getUsbDrives(callback) {
  exec('powershell -Command "Get-WmiObject Win32_LogicalDisk | Where-Object { $_.DriveType -eq 2 } | Select-Object -ExpandProperty DeviceID"', (err, stdout) => {
    if (err || !stdout) return callback([]);
    callback(stdout.trim().split(/\r?\n/).map(d => d.trim()).filter(Boolean));
  });
}

function prepareUsb(drive, format, baseDir, callback) {
  const extSource = path.join(baseDir, 'extension').replace('app.asar', 'app.asar.unpacked');
  const targetDir = path.join(`${drive}\\`, 'extension');
  const doCopy = () => {
    try {
      copyDirRecursive(extSource, targetDir);
      callback(null, `تم نسخ ملفات الإضافة بنجاح إلى (${drive}\\extension)`);
    } catch (e) {
      callback('فشل النسخ: ' + e.message);
    }
  };
  if (format) {
    exec(`cmd /c format ${drive} /FS:FAT32 /Q /Y`, (err) => err ? callback('فشلت تهيئة الفلاشة') : doCopy());
  } else {
    doCopy();
  }
}

module.exports = { getLocalIP, getUsbDrives, prepareUsb };
