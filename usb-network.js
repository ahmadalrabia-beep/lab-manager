const os = require('os');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const AdmZip = require('adm-zip');

const ICON_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAW0lEQVR4nO3BMQEAAADCoPVPbQ0PoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeDcG8AAB2S9g0gAAAABJRU5ErkJggg==';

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
      fs.writeFileSync(path.join(targetDir, 'icon128.png'), Buffer.from(ICON_BASE64, 'base64'));
      const zip = new AdmZip();
      zip.addLocalFolder(targetDir);
      const desktopZip = path.join(os.homedir(), 'Desktop', 'dar-alhikma-extension.zip');
      zip.writeZip(desktopZip);
      zip.writeZip(path.join(`${drive}\\`, 'dar-alhikma-extension.zip'));
      callback(null, `تم تجهيز الفلاشة وتوليد ملف المتجر (dar-alhikma-extension.zip) على سطح المكتب والفلاشة بنجاح!`);
    } catch (e) {
      callback('فشل التجهيز: ' + e.message);
    }
  };
  if (format) exec(`cmd /c format ${drive} /FS:FAT32 /Q /Y`, (err) => err ? callback('فشلت تهيئة الفلاشة') : doCopy());
  else doCopy();
}

module.exports = { getLocalIP, getUsbDrives, prepareUsb };
