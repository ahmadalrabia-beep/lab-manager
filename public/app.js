const ws = new WebSocket(`ws://${window.location.host}`);
let focusedStudentId = null, isMutedAll = true, isWhitelistActive = false, allLogsCache = [];

fetch('/api/server-info').then(r => r.json()).then(info => {
  document.getElementById('serverIpBadge').textContent = `IP: ${info.ip}`;
  document.getElementById('labSelect').value = info.labName || 'المعمل الأول';
  document.getElementById('teacherNameInput').value = info.teacherName || '';
  document.getElementById('studentsCountDisplay').textContent = info.studentsCount || 0;
  document.getElementById('visitorsCountDisplay').textContent = info.visitorsCount || 0;
}).catch(() => {});

function saveTeacherProfile() {
  fetch('/api/server-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ labName: document.getElementById('labSelect').value, teacherName: document.getElementById('teacherNameInput').value.trim() || 'معلم الحاسب' }) });
}

async function syncAlamthalNow() {
  const res = await fetch('/api/sync-alamthal', { method: 'POST' });
  const data = await res.json();
  if (data.success && data.count) document.getElementById('studentsCountDisplay').textContent = data.count;
  alert(data.message);
}

async function prepareUsbFlash() {
  const res = await fetch('/api/usb-drives'), data = await res.json();
  if (!data.drives?.length) return alert('لم يتم العثور على فلاشة USB!');
  const drive = data.drives[0];
  const shouldFormat = confirm(`تم اكتشاف الفلاشة (${drive}). هل تريد تهيئتها أولاً؟`);
  const prepRes = await fetch('/api/prepare-usb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ drive, format: shouldFormat }) });
  alert((await prepRes.json()).message);
}

ws.onopen = () => { document.getElementById('connectionStatus').textContent = 'متصل'; ws.send(JSON.stringify({ type: 'register_teacher' })); };
ws.onclose = () => { document.getElementById('connectionStatus').textContent = 'منقطع'; };
ws.onmessage = (e) => {
  const d = JSON.parse(e.data);
  if (d.type === 'student_list') updateGrid(d.list);
  else if (d.type === 'student_screen') {
    const img = document.getElementById(`screen-${d.id}`);
    if (img && d.image) img.src = d.image;
    if (focusedStudentId === d.id && d.image) document.getElementById('focusImage').src = d.image;
  } else if (d.type === 'violation_alert') {
    const b = document.getElementById('alertBanner');
    b.classList.remove('hidden');
    b.innerHTML = `<span>⚠️ تنبيه أمني [${d.labName} - ${d.pcName}]: (${d.studentName}) — ${d.url}</span><button class="btn danger" onclick="this.parentElement.classList.add('hidden')">إغلاق</button>`;
  }
};

function updateGrid(list) {
  const grid = document.getElementById('studentsGrid');
  document.getElementById('deviceCount').textContent = list.length;
  grid.innerHTML = list.map(s => `<div class="card" onclick="openFocus('${s.id}','${s.labName} - ${s.pcName}','${s.studentName}')"><div class="card-header"><span>${s.labName} | ${s.pcName}</span><span style="color:#10b981">● متصل</span></div><img id="screen-${s.id}" src=""><div class="card-footer">${s.studentClass ? `${s.studentName} (${s.studentClass})` : s.studentName}</div></div>`).join('');
}

function sendGlobalCommand(command) { ws.send(JSON.stringify({ type: 'teacher_command', target: 'all', labFilter: document.getElementById('labSelect').value, command })); }
function sendSingleCommand(action) { if (focusedStudentId) ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action } })); }
function sendUrl(examMode) {
  const url = document.getElementById('urlInput').value.trim();
  if (!url) return alert('يرجى إدخال الرابط أولاً');
  if (examMode) { isWhitelistActive = true; document.getElementById('whitelistToggleBtn').textContent = '🛡️ الحصر: مفعل'; }
  sendGlobalCommand({ action: 'open_url', url, examMode });
}
function toggleGlobalMute() { isMutedAll = !isMutedAll; document.getElementById('muteToggleBtn').textContent = isMutedAll ? '🔇 الصوت: مكتوم' : '🔊 الصوت: مسموح'; sendGlobalCommand({ action: 'set_mute', mute: isMutedAll }); }
function toggleWhitelistMode() { isWhitelistActive = !isWhitelistActive; document.getElementById('whitelistToggleBtn').textContent = isWhitelistActive ? '🛡️ الحصر: مفعل' : '🛡️ الحصر: معطل'; sendGlobalCommand({ action: 'set_whitelist', enabled: isWhitelistActive, allowedUrl: document.getElementById('urlInput').value.trim() }); }
function resetBatch() { if (confirm('تصفير الجلسة لجميع الأجهزة المعروضة؟')) sendGlobalCommand({ action: 'wipe_session' }); }
function deepCleanAll() { if (confirm('حذف جميع الإضافات والإشارات والبيانات من الأجهزة؟')) sendGlobalCommand({ action: 'deep_clean' }); }

function handleVisitorsCSV(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const visitors = e.target.result.split('\n').slice(1).filter(l => l.trim()).map(l => {
      const c = l.split(',');
      return { name: c[0]?.trim(), idNumber: c[1]?.trim(), password: c[2]?.trim() || '' };
    }).filter(v => v.name && v.idNumber);
    ws.send(JSON.stringify({ type: 'upload_visitors', visitors }));
    alert(`تم تحميل ${visitors.length} مختبر زائر بنجاح!`);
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
