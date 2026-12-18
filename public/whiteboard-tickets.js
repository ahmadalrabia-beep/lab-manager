let wbDrawing = false, activeDevicesCache = [], isDarkTheme = false, activeShowcaseId = null, isOpenAccess = false;

async function toggleOpenAccessMode() {
  isOpenAccess = !isOpenAccess;
  const btn = document.getElementById('openAccessBtn');
  btn.textContent = isOpenAccess ? '🔓 الدخول: حر (معلمين/دورة)' : '🔒 الدخول: مقيد للطلاب';
  btn.className = isOpenAccess ? 'nav-btn active-green' : 'nav-btn active-amber';
  await fetch('/api/server-config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ openAccessMode: isOpenAccess }) });
  alert(isOpenAccess ? '🔓 تم تفعيل وضع التصفح الحر! يمكن للمعلمين وضيوف الدورة استخدام الأجهزة الآن بدون سجل مدني.' : '🔒 تم إغلاق التصفح الحر وإعادة قفل التحقق على الطلاب.');
}

function configureAllowedWebsites() {
  const site = prompt('أدخل رابط أو نطاق الموقع المسموح للطلاب العمل عليه فقط خلال هذه الحصة\n(مثال: https://madrasati.sa أو w3schools.com)\nأو اتركه فارغاً لإلغاء الحصر:', document.getElementById('urlInput').value);
  if (site === null) return;
  const cleanSite = site.trim();
  if (!cleanSite) {
    isWhitelistActive = false;
    document.getElementById('whitelistToggleBtn').textContent = '🛡️ وضع الحصر: لا';
    sendGlobalCommand({ action: 'set_whitelist', enabled: false, allowedUrl: '' });
    alert('تم إلغاء حصر المواقع وإتاحة التصفح العادي (مع استمرار حظر المواقع الترفيهية).');
  } else {
    const fullUrl = cleanSite.startsWith('http') ? cleanSite : `https://${cleanSite}`;
    document.getElementById('urlInput').value = fullUrl;
    isWhitelistActive = true;
    document.getElementById('whitelistToggleBtn').textContent = '🛡️ وضع الحصر: نعم';
    sendGlobalCommand({ action: 'open_url', url: fullUrl, examMode: true });
    alert(`🛡️ تم إلزام جميع الطلاب بالعمل على (${fullUrl}) فقط ومنع فتح أي موقع آخر!`);
  }
}

function toggleDarkTheme() {
  isDarkTheme = !isDarkTheme;
  document.body.style.backgroundColor = isDarkTheme ? '#0f172a' : '#f4f7fa';
  document.body.style.color = isDarkTheme ? '#f8fafc' : '#1e293b';
  document.getElementById('themeToggleBtn').textContent = isDarkTheme ? '☀️ نهاري' : '🌓 ليلي';
}

function sendTickerMessage() {
  const text = prompt('اكتب نص الإعلان أو التنبيه الذي سيظهر في أعلى شاشات الطلاب (اتركه فارغاً لإخفائه):');
  if (text === null) return;
  sendGlobalCommand({ action: 'ticker_msg', text: text.trim() });
}

function awardStarToFocused() {
  if (!focusedStudentId) return;
  ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action: 'award_star' } }));
  alert('⭐ تم منح وسام التميز وإرسال الاحتفالية لشاشة الطالب!');
}

function toggleShowcaseStudent() {
  if (!focusedStudentId) return;
  const btn = document.getElementById('showcaseBtn');
  if (activeShowcaseId === focusedStudentId) {
    activeShowcaseId = null; btn.textContent = '🌟 عرض شاشته';
    ws.send(JSON.stringify({ type: 'teacher_command', target: null, command: { action: 'showcase_student' } }));
  } else {
    activeShowcaseId = focusedStudentId; btn.textContent = '⏹️ إيقاف عرض شاشته';
    ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action: 'showcase_student' } }));
  }
}

function openWhiteboardModal() {
  document.getElementById('wbModal').classList.remove('hidden');
  const canvas = document.getElementById('wbCanvas'), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#1e3a8a';
  canvas.onmousedown = (e) => { wbDrawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); };
  canvas.onmousemove = (e) => { if (wbDrawing) { ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke(); } };
  canvas.onmouseup = () => { wbDrawing = false; sendGlobalCommand({ action: 'whiteboard_update', image: canvas.toDataURL('image/jpeg', 0.7) }); };
}
function clearWhiteboard() { const c = document.getElementById('wbCanvas'), ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); sendGlobalCommand({ action: 'whiteboard_update', image: c.toDataURL('image/jpeg', 0.7) }); }
function closeWhiteboardModal() { document.getElementById('wbModal').classList.add('hidden'); sendGlobalCommand({ action: 'whiteboard_update', image: null }); }
async function openTicketsModal() { document.getElementById('ticketsModal').classList.remove('hidden'); const list = await (await fetch('/api/tickets')).json(); document.getElementById('ticketsTableBody').innerHTML = list.map((t, i) => `<tr><td>${i + 1}</td><td>${t.timestamp}</td><td>${t.labName} - <strong>${t.pcName}</strong></td><td>${t.studentName}</td><td>${t.issue}</td><td>${t.status}</td><td><button class="btn success" onclick="resolveTicketItem(${t.id})">تم الإصلاح</button></td></tr>`).join(''); }
function closeTicketsModal() { document.getElementById('ticketsModal').classList.add('hidden'); }
async function resolveTicketItem(id) { await fetch('/api/tickets/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }); openTicketsModal(); }
async function clearAllTickets() { if (confirm('مسح سجل الأعطال؟')) { await fetch('/api/tickets', { method: 'DELETE' }); openTicketsModal(); } }
function openAttendanceReport() { document.getElementById('attReportModal').classList.remove('hidden'); const lab = document.getElementById('labSelect').value, teacher = document.getElementById('teacherNameInput').value || 'معلم الحاسب'; document.getElementById('attReportMeta').textContent = `التاريخ: ${new Date().toLocaleDateString('ar-SA')}  |  المعمل: ${lab}  |  المعلم: ${teacher}`; const present = activeDevicesCache.filter(s => s.studentName && s.studentName !== 'بانتظار التسجيل'); document.getElementById('attReportBody').innerHTML = present.map((s, i) => `<tr><td>${i + 1}</td><td><strong>${s.studentName}</strong></td><td>${s.studentClass || '-'}</td><td>${s.pcName}</td><td>${s.loginTime || '-'}</td><td>حاضر ✅</td></tr>`).join(''); }
function closeAttendanceReport() { document.getElementById('attReportModal').classList.add('hidden'); }
