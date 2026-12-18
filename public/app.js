const ws = new WebSocket(`ws://${window.location.host}`);
let focusedStudentId = null, isMutedAll = true, isWhitelistActive = false, isMaintenance = false, allLogsCache = [];

function playAlarmSound(freq = 880) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(), osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.35);
  } catch (e) {}
}

fetch('/api/server-info').then(r => r.json()).then(info => {
  document.getElementById('serverIpBadge').textContent = `IP: ${info.ip}`;
  document.getElementById('labSelect').value = info.labName || 'المعمل الأول';
  document.getElementById('teacherNameInput').value = info.teacherName || '';
  document.getElementById('studentsCountDisplay').textContent = info.studentsCount || 0;
  document.getElementById('visitorsCountDisplay').textContent = info.visitorsCount || 0;
  savedSeatingMap = info.seatingMap || {};
}).catch(() => {});

function saveTeacherProfile() { fetch('/api/server-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ labName: document.getElementById('labSelect').value, teacherName: document.getElementById('teacherNameInput').value.trim() || 'معلم الحاسب' }) }); }
async function syncBiometricsNow() { const d = await (await fetch('/api/sync-biometrics', { method: 'POST' })).json(); if (d.success && d.count) document.getElementById('studentsCountDisplay').textContent = d.count; alert(d.message); }
async function prepareUsbFlash() {
  const data = await (await fetch('/api/usb-drives')).json();
  if (!data.drives?.length) return alert('لم يتم العثور على فلاشة USB!');
  const drive = data.drives[0], shouldFormat = confirm(`تم اكتشاف الفلاشة (${drive}). هل تريد تهيئتها أولاً؟`);
  alert((await (await fetch('/api/prepare-usb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ drive, format: shouldFormat }) })).json()).message);
}

ws.onopen = () => { document.getElementById('connectionStatus').textContent = 'متصل'; ws.send(JSON.stringify({ type: 'register_teacher' })); };
ws.onclose = () => { document.getElementById('connectionStatus').textContent = 'منقطع'; };
ws.onmessage = (e) => {
  const d = JSON.parse(e.data);
  if (d.type === 'student_list') { activeDevicesCache = d.list; updateGrid(d.list); }
  else if (d.type === 'student_screen') { const img = document.getElementById(`screen-${d.id}`); if (img && d.image) img.src = d.image; if (focusedStudentId === d.id && d.image) document.getElementById('focusImage').src = d.image; }
  else if (d.type === 'poll_update') renderPollResults(d.results);
  else if (d.type === 'work_submitted') { playAlarmSound(600); const b = document.getElementById('alertBanner'); b.classList.remove('hidden'); b.style.background = '#dcfce7'; b.style.color = '#166534'; b.innerHTML = `<span>📥 استلام عمل جديد: الطالب (${d.studentName}) سلّم الملف (${d.fileName})</span><button class="btn success" onclick="this.parentElement.classList.add('hidden')">تم</button>`; }
  else if (d.type === 'hand_alert' || d.type === 'issue_alert') { playAlarmSound(520); const b = document.getElementById('alertBanner'); b.classList.remove('hidden'); b.style.background = d.type === 'issue_alert' ? '#fef3c7' : '#dbeafe'; b.style.color = d.type === 'issue_alert' ? '#92400e' : '#1e40af'; const msg = d.type === 'issue_alert' ? `🛠️ بلاغ عطل [${d.labName} - ${d.pcName}] من (${d.studentName}): ${d.issue}` : `🙋‍♂️ طلب مساعدة من [${d.labName} - ${d.pcName}]: (${d.studentName})`; b.innerHTML = `<span>${msg}</span><button class="btn primary" onclick="this.parentElement.classList.add('hidden')">تم</button>`; }
  else if (d.type === 'violation_alert' || d.type === 'device_disconnected') { playAlarmSound(880); const b = document.getElementById('alertBanner'); b.classList.remove('hidden'); b.style.background = '#fef2f2'; b.style.color = '#991b1b'; const text = d.type === 'device_disconnected' ? `🚨 انقطاع أو فصل الإضافة في [${d.labName} - ${d.pcName}]: (${d.studentName})` : `⚠️ تنبيه أمني [${d.labName} - ${d.pcName}]: (${d.studentName}) — ${d.url}`; b.innerHTML = `<span>${text}</span><button class="btn danger" onclick="this.parentElement.classList.add('hidden')">إغلاق</button>`; }
};

function updateGrid(list) {
  document.getElementById('deviceCount').textContent = list.length;
  document.getElementById('studentsGrid').innerHTML = list.map(s => {
    const borderStyle = s.hasIssue ? 'border: 3px solid #f59e0b;' : (s.handRaised ? 'border: 3px solid #0284c7; box-shadow: 0 0 18px rgba(2,132,199,0.5);' : '');
    const starsTag = s.stars > 0 ? `<span style="background:#fef3c7;color:#b45309;padding:2px 6px;border-radius:999px;font-size:0.75rem;margin-right:4px;">⭐ ${s.stars}</span>` : '';
    const statusTag = s.hasIssue ? '<span style="background:#f59e0b;color:white;padding:2px 8px;border-radius:999px;font-size:0.75rem;">🛠️ عطل</span>' : (s.handRaised ? '<span style="background:#0284c7;color:white;padding:2px 8px;border-radius:999px;font-size:0.75rem;">✋ مساعدة</span>' : '<span style="color:#10b981">● متصل</span>');
    return `<div class="card" data-devid="${s.id}" style="${borderStyle}" onclick="openFocus('${s.id}','${s.labName} - ${s.pcName}','${s.studentName}')"><div class="card-header"><span>${s.labName} | ${s.pcName} ${starsTag}</span>${statusTag}</div><img id="screen-${s.id}" src=""><div class="card-footer">${s.studentClass ? `${s.studentName} (${s.studentClass})` : s.studentName}</div></div>`;
  }).join('');
  if (isSeatingMode) applySeatingPositions();
}

function sendGlobalCommand(command) { ws.send(JSON.stringify({ type: 'teacher_command', target: 'all', labFilter: document.getElementById('labSelect').value, command })); }
function sendSingleCommand(action) { if (focusedStudentId) ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action } })); }
function sendUrl(examMode) { const url = document.getElementById('urlInput').value.trim(); if (!url) return alert('أدخل الرابط أولاً'); if (examMode) { isWhitelistActive = true; document.getElementById('whitelistToggleBtn').textContent = '🛡️ وضع الحصر: نعم'; } sendGlobalCommand({ action: 'open_url', url, examMode }); }
function toggleGlobalMute() { isMutedAll = !isMutedAll; document.getElementById('muteToggleBtn').textContent = isMutedAll ? '🔇 الصوت: مكتوم' : '🔊 الصوت: مسموح'; sendGlobalCommand({ action: 'set_mute', mute: isMutedAll }); }
function toggleWhitelistMode() { isWhitelistActive = !isWhitelistActive; document.getElementById('whitelistToggleBtn').textContent = isWhitelistActive ? '🛡️ وضع الحصر: نعم' : '🛡️ وضع الحصر: لا'; sendGlobalCommand({ action: 'set_whitelist', enabled: isWhitelistActive, allowedUrl: document.getElementById('urlInput').value.trim() }); }
function toggleMaintenanceMode() { isMaintenance = !isMaintenance; document.getElementById('maintToggleBtn').textContent = isMaintenance ? '🔧 وضع الصيانة: نعم' : '🔧 وضع الصيانة: لا'; sendGlobalCommand({ action: 'set_maintenance', enabled: isMaintenance }); }
function resetBatch() { if (confirm('تصفير الجلسة لجميع الأجهزة المعروضة؟')) sendGlobalCommand({ action: 'wipe_session' }); }
function deepCleanAll() { if (confirm('حذف جميع الإضافات والإشارات والبيانات من الأجهزة؟')) sendGlobalCommand({ action: 'deep_clean' }); }

function handleVisitorsCSV(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const visitors = e.target.result.split(/\r?\n/).slice(1).filter(l => l.trim()).map(l => {
      const c = l.split(/[,;\t]/).map(x => x.replace(/^"|"$/g, '').trim());
      return { name: c[0] || '', idNumber: c[1] || '', email: c[2] || '', password: c[3] || '' };
    }).filter(v => v.name && v.idNumber);
    ws.send(JSON.stringify({ type: 'upload_visitors', visitors }));
    alert(`تم تحميل (${visitors.length}) مختبر زائر ببياناتهم الكاملة (الاسم، الهوية، البريد، كلمة المرور)!`);
    openVisitorsModal();
  };
  reader.readAsText(file, 'UTF-8');
}

function openFocus(id, pc, name) { focusedStudentId = id; document.getElementById('focusTitle').textContent = `${pc} - ${name}`; document.getElementById('focusImage').src = document.getElementById(`screen-${id}`).src; document.getElementById('focusModal').classList.remove('hidden'); ws.send(JSON.stringify({ type: 'teacher_command', target: id, command: { action: 'high_fps', enabled: true } })); }
function closeFocus() { if (focusedStudentId) ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action: 'high_fps', enabled: false } })); focusedStudentId = null; document.getElementById('focusModal').classList.add('hidden'); }
async function openLogsModal() { document.getElementById('logsModal').classList.remove('hidden'); allLogsCache = await (await fetch('/api/logs')).json(); renderLogsTable(allLogsCache); }
function closeLogsModal() { document.getElementById('logsModal').classList.add('hidden'); }
function renderLogsTable(logs) { document.getElementById('logsTableBody').innerHTML = logs.map(l => `<tr><td>${l.timestamp}</td><td>${l.labName||'-'}</td><td>${l.pcName||'-'}</td><td><strong>${l.studentName||'-'}</strong></td><td>${l.studentClass||'-'}</td><td>${l.teacherName||'-'}</td><td>${l.event||'-'}</td><td dir="ltr">${l.url||'-'}</td></tr>`).join(''); }
function filterLogsTable() { const q = document.getElementById('logSearchInput').value.toLowerCase(); renderLogsTable(allLogsCache.filter(l => JSON.stringify(l).toLowerCase().includes(q))); }
async function clearAllLogs() { if (confirm('مسح السجل؟')) { await fetch('/api/logs', { method: 'DELETE' }); renderLogsTable([]); } }
