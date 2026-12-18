const ZKLib = require('node-zklib');
const store = require('./storage-manager');

const BIO_DEVICES = new Array('10.5.50.6', '10.5.50.214', '10.5.50.215', '10.5.50.216');
let trackedDateStr = '';

function isClearAllowedNow() {
  const now = new Date();
  const day = now.getDay(); // 5 = الجمعة، 6 = السبت
  if (day === 5 || day === 6) return true;
  return now.getHours() >= 11;
}

async function connectZkDevice(ip) {
  const ports = new Array(4000, 5200, 0);
  for (const inport of ports) {
    const zk = new ZKLib(ip, 4370, 20000, inport);
    try { await zk.createSocket(); return zk; } catch (e) { try { await zk.disconnect(); } catch (err) {} }
  }
  return null;
}

async function readDeviceDeep(ip) {
  const zk = await connectZkDevice(ip);
  if (!zk) return { ip, ok: false, users: new Array(), logs: new Array() };
  try {
    const usersRes = await zk.getUsers(), logsRes = await zk.getAttendances();
    await zk.disconnect();
    return { ip, ok: true, users: Array.isArray(usersRes?.data) ? usersRes.data : new Array(), logs: Array.isArray(logsRes?.data) ? logsRes.data : new Array() };
  } catch (e) { try { await zk.disconnect(); } catch (err) {} return { ip, ok: false, users: new Array(), logs: new Array() }; }
}

function getLocalDayKey(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  return (isNaN(d.getTime()) || d.getFullYear() < 2024) ? '' : `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

async function syncDirectBiometrics(onUpdatedCallback) {
  const roster = store.getRoster();
  if (!roster.length) return { success: false, message: 'يرجى استيراد كشف طلاب المدرسة أولاً!' };
  const todayKey = getLocalDayKey(new Date()), isNewDay = trackedDateStr !== todayKey; trackedDateStr = todayKey;
  const devicesData = await Promise.all(BIO_DEVICES.map(ip => readDeviceDeep(ip)));
  const presentTokens = new Set(), devSummary = new Array();

  for (const dev of devicesData) {
    const idToCardMap = new Map();
    for (const u of dev.users) { const uid = String(u.userId || u.uid || '').trim(), card = String(u.cardno || '').trim(); if (uid) idToCardMap.set(uid, card); }
    const todayLogs = dev.logs.filter(l => getLocalDayKey(l.recordTime) === todayKey);
    devSummary.push(`جهاز ${dev.ip.split('.').pop()}: (${todayLogs.length})`);
    for (const log of todayLogs) {
      const rawId = String(log.deviceUserId || '').trim(), card = idToCardMap.get(rawId) || '';
      if (rawId) presentTokens.add(rawId);
      if (card && card !== '0') presentTokens.add(card);
    }
  }

  let presentCount = 0;
  const updatedRoster = roster.map(student => {
    const fullId = String(student.idNumber).trim();
    const matchedNow = presentTokens.has(fullId) || presentTokens.has(fullId.slice(0, 9)) || presentTokens.has(fullId.slice(-9)) || presentTokens.has(fullId.slice(-5));
    const isPresent = matchedNow || (!isNewDay && student.status === 'حاضر');
    if (isPresent) presentCount++;
    return { ...student, status: isPresent ? 'حاضر' : 'غائب' };
  });
  store.saveRoster(updatedRoster);
  if (onUpdatedCallback) onUpdatedCallback(updatedRoster.length);
  return { success: true, count: updatedRoster.length, message: `✅ تم التحديث التراكمي!\nالحاضرون اليوم: (${presentCount}) من أصل (${updatedRoster.length}) طالب.\n${devSummary.join(' | ')}` };
}

async function previewDeviceLogsCount() {
  if (!isClearAllowedNow()) return { allowed: false, message: '⛔ عملية محمية: في أيام الدراسة لا يُسمح بحذف سجلات البصمة قبل الساعة 11:00 صباحاً (متاح دائماً يومي الجمعة والسبت)!' };
  const devicesData = await Promise.all(BIO_DEVICES.map(ip => readDeviceDeep(ip)));
  let total = 0;
  const details = devicesData.map(d => { total += d.logs.length; return `• جهاز (${d.ip}): ${d.ok ? d.logs.length + ' سجل' : 'غير متصل'}`; });
  return { allowed: true, total, detailsText: details.join('\n') };
}

async function executeClearDeviceLogs() {
  if (!isClearAllowedNow()) return { success: false, message: '⛔ مرفوض: غير مسموح في هذا التوقيت.' };
  const results = new Array();
  for (const ip of BIO_DEVICES) {
    const zk = await connectZkDevice(ip);
    if (zk) { try { await zk.clearAttendanceLog(); results.push(`✅ ${ip}: تم التصفير`); await zk.disconnect(); } catch (e) { results.push(`❌ ${ip}: فشل`); } }
    else results.push(`⚠️ ${ip}: غير متصل`);
  }
  return { success: true, message: `تم تنفيذ عملية تصفير سجلات الحضور (مع بقاء بيانات وبصمات الطلاب سليمة 100%):\n${results.join('\n')}` };
}

module.exports = { syncDirectBiometrics, previewDeviceLogsCount, executeClearDeviceLogs };
