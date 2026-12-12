let isSeatingMode = false;
let savedSeatingMap = {};

function toggleSeatingView() {
  isSeatingMode = !isSeatingMode;
  const grid = document.getElementById('studentsGrid');
  const btn = document.getElementById('seatingToggleBtn');
  if (isSeatingMode) {
    grid.style.display = 'block';
    grid.style.position = 'relative';
    grid.style.height = '75vh';
    grid.style.background = 'radial-gradient(#cbd5e1 1px, transparent 1px)';
    grid.style.backgroundSize = '24px 24px';
    btn.textContent = '▦ عرض الشبكة';
    applySeatingPositions();
  } else {
    grid.removeAttribute('style');
    btn.textContent = '🗺️ خريطة الطاولات';
    document.querySelectorAll('.card').forEach(c => c.removeAttribute('style'));
  }
}

function applySeatingPositions() {
  document.querySelectorAll('.card').forEach((card, idx) => {
    const devId = card.dataset.devid;
    const pos = savedSeatingMap[devId] || { x: (idx % 5) * 260 + 20, y: Math.floor(idx / 5) * 210 + 20 };
    card.style.position = 'absolute';
    card.style.width = '240px';
    card.style.left = pos.x + 'px';
    card.style.top = pos.y + 'px';
    card.draggable = true;
    card.ondragend = async (e) => {
      const rect = document.getElementById('studentsGrid').getBoundingClientRect();
      const x = Math.max(0, Math.round(e.clientX - rect.left - 120));
      const y = Math.max(0, Math.round(e.clientY - rect.top - 80));
      card.style.left = x + 'px';
      card.style.top = y + 'px';
      savedSeatingMap = await (await fetch('/api/seating', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: devId, x, y }) })).json();
    };
  });
}

function launchQuickPoll() {
  const question = prompt('اكتب سؤال الاستبيان السريع للطلاب:', 'هل أتقنت مهارة درس اليوم؟');
  if (!question) return;
  const optsRaw = prompt('اكتب الخيارات مفصولة بفاصلة (,):', 'نعم أتقنتها، أحتاج مراجعة، لدي سؤال');
  if (!optsRaw) return;
  const options = optsRaw.split(/[،,]/).map(o => o.trim()).filter(Boolean);
  sendGlobalCommand({ action: 'start_poll', question, options });
  document.getElementById('pollResultsBar').classList.remove('hidden');
  document.getElementById('pollResultsText').textContent = `📊 الاستبيان نشط (${question}) — بانتظار إجابات الطلاب...`;
}

function renderPollResults(results) {
  const total = Object.values(results).reduce((a, b) => a + b, 0);
  const summary = Object.entries(results).map(([k, v]) => `${k}: ${v} (${Math.round((v / total) * 100)}%)`).join('  |  ');
  document.getElementById('pollResultsText').textContent = `📊 نتائج الاستبيان (إجمالي ${total}): ${summary}`;
}

function sendWhisperToFocused() {
  if (!focusedStudentId) return;
  const text = prompt('اكتب الرسالة الخاصة التي ستظهر على شاشة هذا الطالب فقط:');
  if (text && text.trim()) ws.send(JSON.stringify({ type: 'teacher_command', target: focusedStudentId, command: { action: 'whisper_msg', text: text.trim() } }));
}

async function openHealthModal() {
  document.getElementById('healthModal').classList.remove('hidden');
  const list = await (await fetch('/api/device-health')).json();
  document.getElementById('healthTableBody').innerHTML = list.map((d, i) => `<tr><td>${i + 1}</td><td>${d.labName}</td><td><strong>${d.pcName}</strong></td><td>${d.status === 'متصل' ? '🟢 متصل' : '🔴 غير متصل'}</td><td>${d.lastSeen}</td></tr>`).join('');
}
function closeHealthModal() { document.getElementById('healthModal').classList.add('hidden'); }
