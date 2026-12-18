const ZKLib = require('node-zklib');
const store = require('./storage-manager');

const BIO_DEVICES = new Array('10.5.50.6', '10.5.50.214', '10.5.50.215', '10.5.50.216');
let trackedDateStr = '';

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

function getLocalDayKey(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(d.getTime()) || d.getFullYear() < 2024) return '';
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة أولاً!' };

  const todayKey = getLocalDayKey(new Date());
  const isNewDay = trackedDateStr !== todayKey;
  trackedDateStr = todayKey;

  const devicesData = await Promise.all(BIO_DEVICES.map(ip => readDeviceDeep(ip)));
  const presentTokens = new Set();
  const devSummary = new Array();

  for (const dev of devicesData) {
    const idToCardMap = new Map();
    for (const u of dev.users) {
      const uid = String(u.userId || u.uid || '').trim();
      const card = String(u.cardno || '').trim();
      if (uid) idToCardMap.set(uid, card);
    }
    const todayLogs = dev.logs.filter(l => getLocalDayKey(l.recordTime) === todayKey);
    devSummary.push(`جهاز ${dev.ip.split('.').pop()}: (${todayLogs.length})`);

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
    const matchedNow = presentTokens.has(fullId) || presentTokens.has(fullId.slice(0, 9)) || presentTokens.has(fullId.slice(-9)) || presentTokens.has(fullId.slice(-5));
    const wasAlreadyPresentToday = !isNewDay && student.status === 'حاضر';
    const isPresent = matchedNow || wasAlreadyPresentToday;
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });

  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return {
    success: true, count: updatedRoster.length,
    message: `✅ تم التحديث التراكمي السريع!\nإجمالي الحاضرين اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.\n${devSummary.join(' | ')}`
  };
}

module.exports = { syncDirectBiometrics };
