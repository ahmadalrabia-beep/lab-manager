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
      ip,
      users: Array.isArray(usersRes?.data) ? usersRes.data : [],
      logs: Array.isArray(logsRes?.data) ? logsRes.data : []
    };
  } catch (e) {
    try { await zk.disconnect(); } catch (err) {}
    return { ip, users: [], logs: [] };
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
  let sampleDebug = '';

  for (const dev of devicesData) {
    const idToCardMap = new Map();
    for (const u of dev.users) {
      const uid = String(u.userId || u.uid || '').trim();
      const card = String(u.cardno || '').trim();
      if (uid) idToCardMap.set(uid, card);
    }

    const todayLogs = dev.logs.filter(l => isSameLocalDay(l.recordTime));
    if (!sampleDebug && todayLogs.length > 0) {
      const s = todayLogs[todayLogs.length - 1];
      sampleDebug = `\n[عينة من ${dev.ip}: ID=${s.deviceUserId}, Card=${idToCardMap.get(String(s.deviceUserId).trim()) || 'none'}, Time=${s.recordTime}]`;
    }

    for (const log of todayLogs) {
      const rawId = String(log.deviceUserId || '').trim();
      const card = idToCardMap.get(rawId) || '';
      if (rawId) presentTokens.add(rawId);
      if (card && card !== '0') presentTokens.add(card);
    }
  }

  let presentCount = 0;
  const updatedRoster = roster.map(student => {
    const fullId = String(student.idNumber).trim();
    const isPresent = presentTokens.has(fullId) || presentTokens.has(fullId.slice(-9)) || presentTokens.has(fullId.slice(-8)) || presentTokens.has(fullId.slice(-5));
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });

  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return {
    success: true,
    count: updatedRoster.length,
    message: `تم التحديث المباشر من أجهزة البصمة الأربعة!\nالحاضرون اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.${sampleDebug}`
  };
}

module.exports = { syncDirectBiometrics };
