const os = require('os');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { exec } = require('child_process');
const AdmZip = require('adm-zip');

function generateValidPng128() {
  const w = 128, h = 128;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const idx = y * (w * 3 + 1) + 1 + x * 3;
      const border = x < 8 || y < 8 || x >= w - 8 || y >= h - 8;
      raw[idx] = border ? 255 : 2;       // R (#0284c7)
      raw[idx + 1] = border ? 255 : 132; // G
      raw[idx + 2] = border ? 255 : 199; // B
    }
  }
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    return c;
  });
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const t = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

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
    const s = path.join(src, entry.name), d = path.join(dest, entry.name);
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
      fs.writeFileSync(path.join(targetDir, 'icon128.png'), generateValidPng128());
      const zip = new AdmZip();
      zip.addLocalFolder(targetDir);
      zip.writeZip(path.join(os.homedir(), 'Desktop', 'dar-alhikma-extension.zip'));
      zip.writeZip(path.join(`${drive}\\`, 'dar-alhikma-extension.zip'));
      callback(null, 'تم تجهيز الفلاشة وتوليد ملف المتجر (dar-alhikma-extension.zip) بأيقونة معتمدة 100%!');
    } catch (e) { callback('فشل التجهيز: ' + e.message); }
  };
  if (format) exec(`cmd /c format ${drive} /FS:FAT32 /Q /Y`, (err) => err ? callback('فشلت تهيئة الفلاشة') : doCopy());
  else doCopy();
}

module.exports = { getLocalIP, getUsbDrives, prepareUsb };
