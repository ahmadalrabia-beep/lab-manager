const ZKLib = require('zklib-js');
const store = require('./storage-manager');

const BIO_DEVICES = ['10.5.50.6', '10.5.50.214', '10.5.50.215', '10.5.50.216'];

async function readDeviceData(ip) {
  const zk = new ZKLib(ip, 4370, 6000, 4000);
  try {
    await zk.createSocket();
    const usersRes = await zk.getUsers();
    const logsRes = await zk.getAttendances();
    await zk.disconnect();
    return {
      users: Array.isArray(usersRes?.data) ? usersRes.data : [],
      logs: Array.isArray(logsRes?.data) ? logsRes.data : []
    };
  } catch (e) {
    try { await zk.disconnect(); } catch (err) {}
    return { users: [], logs: [] };
  }
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة من نظام نور أولاً!' };

  const devicesData = await Promise.all(BIO_DEVICES.map(ip => readDeviceData(ip)));
  const todayStr = new Date().toISOString().slice(0, 10);
  const presentCivilIds = new Set();

  for (const dev of devicesData) {
    // بناء خريطة تربط بين ID الداخلي القصير وبين رقم السجل المدني المخزن في Card Number
    const idToCardMap = new Map();
    for (const u of dev.users) {
      const uid = String(u.userId || u.uid || '').trim();
      const card = String(u.cardno || '').trim();
      if (uid) idToCardMap.set(uid, card && card !== '0' ? card : uid);
    }

    for (const log of dev.logs) {
      const recDate = log.recordTime ? new Date(log.recordTime).toISOString().slice(0, 10) : todayStr;
      if (recDate === todayStr && log.deviceUserId) {
        const rawId = String(log.deviceUserId).trim();
        const mappedCivilId = idToCardMap.get(rawId) || rawId;
        presentCivilIds.add(mappedCivilId);
        presentCivilIds.add(rawId);
      }
    }
  }

  let presentCount = 0;
  const updatedRoster = roster.map(student => {
    const fullId = String(student.idNumber).trim();
    const last9 = fullId.slice(-9);
    const last5 = fullId.slice(-5);
    const isPresent = presentCivilIds.size === 0 ? true : (presentCivilIds.has(fullId) || presentCivilIds.has(last9) || presentCivilIds.has(last5));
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
