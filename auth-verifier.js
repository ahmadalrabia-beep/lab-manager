const store = require('./storage-manager');

function verifyStudent(studentId, civilId, deviceId, studentsMap, teacherName) {
  const record = store.getCombinedFullRoster().find(s => s.idNumber === studentId);
  if (!record) return { success: false, message: 'البيانات غير موجودة في النظام!' };

  if (record.status && !['حاضر', 'present', '1'].includes(record.status)) {
    return { success: false, message: 'عذراً، الطالب مسجل كـ (غائب) في نظام البصمة اليوم!' };
  }

  const dev = studentsMap.get(deviceId);
  if (String(record.idNumber).trim() !== String(civilId).trim()) {
    if (dev) {
      store.appendLog({
        event: '⚠️ فشل السجل المدني', labName: dev.labName, pcName: dev.pcName,
        studentName: record.name, studentClass: record.studentClass, teacherName, url: '-'
      });
    }
    return { success: false, message: 'رقم السجل المدني غير صحيح!' };
  }

  for (const [otherId, st] of studentsMap.entries()) {
    if (otherId !== deviceId && st.civilId === civilId) {
      const msg = `محاولة انتحال! (${dev ? dev.pcName : deviceId}) حاول الدخول باسم (${record.name}) المسجل على (${st.pcName})`;
      store.appendLog({
        event: '🚨 محاولة انتحال', labName: dev ? dev.labName : '-', pcName: dev ? dev.pcName : '-',
        studentName: record.name, studentClass: record.studentClass, teacherName, url: msg
      });
      return { success: false, message: 'هذا الحساب مسجل دخوله حالياً على جهاز آخر!', alert: msg, dev };
    }
  }

  return {
    success: true,
    student: { name: record.name, studentClass: record.studentClass, idNumber: record.idNumber, password: record.password || '' }
  };
}

module.exports = { verifyStudent };
