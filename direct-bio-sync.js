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

function isSameLocalDay(dateInput) {
  if (!dateInput) return true;
  const d = new Date(dateInput), now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة أولاً!' };

  const devicesData = await Promise.all(BIO_DEVICES.map(ip => readDeviceData(ip)));
  const presentTokens = new Set();

  for (const dev of devicesData) {
    const idToCardMap = new Map();
    for (const u of dev.users) {
      const uid = String(u.userId || u.uid || '').trim();
      const card = String(u.cardno || '').trim();
      if (uid) idToCardMap.set(uid, card);
    }

    for (const log of dev.logs) {
      if (isSameLocalDay(log.recordTime) && log.deviceUserId) {
        const rawId = String(log.deviceUserId).trim();
        const card = idToCardMap.get(rawId) || '';
        if (rawId) presentTokens.add(rawId);
        if (card && card !== '0') presentTokens.add(card);
      }
    }
  }

  let presentCount = 0;
  const updatedRoster = roster.map(student => {
    const fullId = String(student.idNumber).trim();
    const first9 = fullId.slice(0, 9);
    const last9 = fullId.slice(-9);
    const last5 = fullId.slice(-5);
    const isPresent = presentTokens.has(fullId) || presentTokens.has(first9) || presentTokens.has(last9) || presentTokens.has(last5);
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });

  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return {
    success: true,
    count: updatedRoster.length,
    message: `تم التحديث المباشر من أجهزة البصمة الأربعة بنجاح!\nالحاضرون اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.`
  };
}

module.exports = { syncDirectBiometrics };
