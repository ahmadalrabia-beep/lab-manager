const fs = require('fs');
const path = require('path');
const os = require('os');

const SHARED_DIR = path.join(os.tmpdir(), 'dar-alhikma-shared-files');
if (!fs.existsSync(SHARED_DIR)) fs.mkdirSync(SHARED_DIR, { recursive: true });

let currentSharedFile = null;

function saveSharedFile(fileName, base64Data) {
  const cleanName = path.basename(fileName);
  const filePath = path.join(SHARED_DIR, cleanName);
  const buffer = Buffer.from(base64Data.split(',').pop(), 'base64');
  fs.writeFileSync(filePath, buffer);
  currentSharedFile = { name: cleanName, path: filePath };
  return cleanName;
}

function getSharedFile() {
  return currentSharedFile;
}

module.exports = { saveSharedFile, getSharedFile };
