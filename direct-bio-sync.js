const ZKLib = require('node-zklib');
const store = require('./storage-manager');

const BIO_DEVICES = new Array('10.5.50.6', '10.5.50.214', '10.5.50.215', '10.5.50.216');

async function readDeviceDeep(ip) {
  const ports = new Array(4000, 5200, 0);
  for (const inport of ports) {
    const zk = new ZKLib(ip, 4370, 20000, inport);
    try {
      await zk.createSocket();
      const usersRes = await zk.getUsers();
      const logsRes = await zk.getAttendances();
      await zk.disconnect();
      const users = Array.isArray(usersRes?.data) ? usersRes.data : new Array();
      const logs = Array.isArray(logsRes?.data) ? logsRes.data : new Array();
      if (users.length > 0 || logs.length > 0) return { ip, ok: true, users, logs };
    } catch (e) {
      try { await zk.disconnect(); } catch (err) {}
    }
  }
  return { ip, ok: false, users: new Array(), logs: new Array() };
}

function isSameLocalDay(dateInput) {
  if (!dateInput) return false;
  const d = new Date(dateInput), now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة أولاً!' };

  const devicesData = new Array();
  for (const ip of BIO_DEVICES) devicesData.push(await readDeviceDeep(ip));

  const presentTokens = new Set();
  const devSummary = new Array();
  let dev6Debug = '';

  for (const dev of devicesData) {
    const idToCardMap = new Map();
    for (const u of dev.users) {
      const uid = String(u.userId || u.uid || '').trim();
      const card = String(u.cardno || '').trim();
      if (uid) idToCardMap.set(uid, card);
    }
    const todayLogs = dev.logs.filter(l => isSameLocalDay(l.recordTime));
    devSummary.push(`${dev.ip.split('.').pop()}: ${todayLogs.length} من ${dev.logs.length}`);

    if (dev.ip === '10.5.50.6' && dev.logs.length > 0) {
      const last = dev.logs[dev.logs.length - 1];
      dev6Debug = `\n[آخر بصمة في جهاز 6: ID=${last.deviceUserId}, Card=${idToCardMap.get(String(last.deviceUserId).trim()) || 'none'}, Time=${last.recordTime}]`;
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
    const isPresent = presentTokens.has(fullId) || presentTokens.has(fullId.slice(0, 9)) || presentTokens.has(fullId.slice(-9)) || presentTokens.has(fullId.slice(-5));
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });

  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return {
    success: true, count: updatedRoster.length,
    message: `الحاضرون اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.\nالتفصيل: ${devSummary.join(' | ')}${dev6Debug}`
  };
}

module.exports = { syncDirectBiometrics };
