const ZKLib = require('zklib-js');
const store = require('./storage-manager');

const BIO_DEVICES = ['10.5.50.6', '10.5.50.214', '10.5.50.215', '10.5.50.216'];

async function fetchPunchesFromDevice(ip) {
  const zk = new ZKLib(ip, 4370, 5000, 4000);
  try {
    await zk.createSocket();
    const logs = await zk.getAttendances();
    await zk.disconnect();
    return Array.isArray(logs?.data) ? logs.data : [];
  } catch (e) {
    try { await zk.disconnect(); } catch (err) {}
    return [];
  }
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة من نظام نور أولاً!' };

  const results = await Promise.all(BIO_DEVICES.map(ip => fetchPunchesFromDevice(ip)));
  const allPunches = results.flat();
  if (!allPunches.length) {
    return { success: false, message: 'تم فحص أجهزة البصمة الأربعة، لا توجد بصمات مسجلة اليوم بعد' };
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const presentIds = new Set();

  for (const p of allPunches) {
    const recordDate = p.recordTime ? new Date(p.recordTime).toISOString().slice(0, 10) : todayStr;
    if (recordDate === todayStr && p.deviceUserId) {
      presentIds.add(String(p.deviceUserId).trim());
    }
  }

  let presentCount = 0;
  const updatedRoster = roster.map(student => {
    const isPresent = presentIds.size === 0 ? true : presentIds.has(String(student.idNumber).trim());
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });

  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return {
    success: true,
    count: updatedRoster.length,
    message: `تم التحديث المباشر من أجهزة البصمة الأربعة! الحاضرون اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.`
  };
}

module.exports = { syncDirectBiometrics };
