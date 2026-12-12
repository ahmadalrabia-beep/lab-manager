const fs = require('fs');
const path = require('path');
const os = require('os');

const SUBMISSIONS_ROOT = path.join(os.homedir(), 'Desktop', 'أعمال_طلاب_دار_الحكمة');
if (!fs.existsSync(SUBMISSIONS_ROOT)) fs.mkdirSync(SUBMISSIONS_ROOT, { recursive: true });

function saveStudentWork(studentClass, studentName, pcName, fileName, base64Data) {
  const safeClass = (studentClass || 'عام').replace(/[\\/:*?"<>|]/g, '_');
  const safeStudent = (studentName || pcName || 'طالب').replace(/[\\/:*?"<>|]/g, '_');
  const targetFolder = path.join(SUBMISSIONS_ROOT, safeClass);
  if (!fs.existsSync(targetFolder)) fs.mkdirSync(targetFolder, { recursive: true });

  const ext = path.extname(fileName);
  const base = path.basename(fileName, ext).replace(/[\\/:*?"<>|]/g, '_');
  const finalName = `${safeStudent}_${base}${ext}`;
  const fullPath = path.join(targetFolder, finalName);

  const buffer = Buffer.from(base64Data.split(',').pop(), 'base64');
  fs.writeFileSync(fullPath, buffer);
  return { folder: targetFolder, file: finalName };
}

function getSubmissionsFolder() {
  return SUBMISSIONS_ROOT;
}

module.exports = { saveStudentWork, getSubmissionsFolder };
