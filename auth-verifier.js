const store = require('./storage-manager');

function verifyStudent(studentId, civilId, deviceId, activeStudentsMap, teacherName) {
  const cleanCivil = String(civilId || '').trim();
  if (!cleanCivil) return { success: false, message: 'يرجى إدخال رقم السجل المدني.' };

  const allStudents = store.getRoster();
  const allVisitors = store.getVisitors();
  let matched = null;

  if (studentId === 'VISITOR_DIRECT') {
    matched = allVisitors.find(v => String(v.idNumber).trim() === cleanCivil);
    if (!matched) return { success: false, message: 'عذراً، رقم السجل المدني غير مدرج في كشف المختبرين الزوار!' };
  } else {
    const combined = [...allStudents, ...allVisitors];
    matched = combined.find(s => String(s.id) === String(studentId));
    if (!matched) return { success: false, message: 'لم يتم العثور على الاسم في الكشوفات.' };
    if (String(matched.idNumber).trim() !== cleanCivil) {
      return { success: false, message: 'رقم السجل المدني غير مطابق للاسم المختار!' };
    }
  }

  if (matched.type === 'school') {
    const isPresent = !matched.status || ['حاضر', 'present', '1'].includes(matched.status);
    if (!isPresent) {
      return { success: false, message: 'عذراً، حالتك مسجلة (غائب) في البصمة اليوم. يرجى مراجعة المعلم.' };
    }
  }

  for (const [otherDevId, devInfo] of activeStudentsMap.entries()) {
    if (otherDevId !== deviceId && devInfo.civilId === cleanCivil) {
      return {
        success: false,
        message: `هذا السجل المدني مسجل الدخول حالياً على جهاز آخر (${devInfo.pcName})!`,
        alert: `🚨 محاولة تكرار السجل المدني (${matched.name}) على جهازين!`
      };
    }
  }

  return {
    success: true,
    student: {
      name: matched.name,
      studentClass: matched.studentClass || 'مختبر زائر',
      idNumber: matched.idNumber,
      email: matched.email || '',
      password: matched.password || '',
      type: matched.type
    }
  };
}

module.exports = { verifyStudent };
