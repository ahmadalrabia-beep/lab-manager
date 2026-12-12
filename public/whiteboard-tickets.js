let wbDrawing = false, activeDevicesCache = [];

function openWhiteboardModal() {
  document.getElementById('wbModal').classList.remove('hidden');
  const canvas = document.getElementById('wbCanvas'), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#1e3a8a';

  canvas.onmousedown = (e) => { wbDrawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); };
  canvas.onmousemove = (e) => { if (wbDrawing) { ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke(); } };
  canvas.onmouseup = () => { wbDrawing = false; broadcastWhiteboard(); };
}

function clearWhiteboard() {
  const canvas = document.getElementById('wbCanvas'), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  broadcastWhiteboard();
}

function broadcastWhiteboard() {
  const img = document.getElementById('wbCanvas').toDataURL('image/jpeg', 0.7);
  sendGlobalCommand({ action: 'whiteboard_update', image: img });
}

function closeWhiteboardModal() {
  document.getElementById('wbModal').classList.add('hidden');
  sendGlobalCommand({ action: 'whiteboard_update', image: null });
}

async function openTicketsModal() {
  document.getElementById('ticketsModal').classList.remove('hidden');
  const list = await (await fetch('/api/tickets')).json();
  document.getElementById('ticketsTableBody').innerHTML = list.map((t, i) => `<tr><td>${i + 1}</td><td>${t.timestamp}</td><td>${t.labName} - <strong>${t.pcName}</strong></td><td>${t.studentName}</td><td>${t.issue}</td><td>${t.status}</td><td><button class="btn success" onclick="resolveTicketItem(${t.id})">تم الإصلاح</button></td></tr>`).join('');
}
function closeTicketsModal() { document.getElementById('ticketsModal').classList.add('hidden'); }
async function resolveTicketItem(id) { await fetch('/api/tickets/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }); openTicketsModal(); }
async function clearAllTickets() { if (confirm('مسح سجل الأعطال؟')) { await fetch('/api/tickets', { method: 'DELETE' }); openTicketsModal(); } }

function openAttendanceReport() {
  document.getElementById('attReportModal').classList.remove('hidden');
  const lab = document.getElementById('labSelect').value, teacher = document.getElementById('teacherNameInput').value || 'معلم الحاسب';
  document.getElementById('attReportMeta').textContent = `التاريخ: ${new Date().toLocaleDateString('ar-SA')}  |  المعمل: ${lab}  |  المعلم المشرف: ${teacher}`;
  const present = activeDevicesCache.filter(s => s.studentName && s.studentName !== 'بانتظار التسجيل');
  document.getElementById('attReportBody').innerHTML = present.map((s, i) => `<tr><td>${i + 1}</td><td><strong>${s.studentName}</strong></td><td>${s.studentClass || '-'}</td><td>${s.pcName}</td><td>${s.loginTime || '-'}</td><td>حاضر ✅</td></tr>`).join('');
}
function closeAttendanceReport() { document.getElementById('attReportModal').classList.add('hidden'); }
