let studentsDbCache = [], visitorsDbCache = [];

async function requestClearBioDevices() {
  alert('⏳ جاري فحص عدد السجلات المتراكمة في أجهزة البصمة الأربعة...');
  const preview = await (await fetch('/api/bio-logs-preview')).json();
  if (!preview.allowed) return alert(preview.message);
  if (preview.total === 0) return alert('✅ ذاكرة أجهزة البصمة نظيفة تماماً (0 سجل متراكم).');
  const confirmMsg = `⚠️ تنبيه أمني قبل الحذف:\nتم العثور على إجمالي (${preview.total}) سجل حضور متراكم:\n\n${preview.detailsText}\n\nملاحظة: سيتم حذف سجلات التواريخ فقط وستبقى أسماء وبصمات الطلاب سليمة 100%.\nهل أنت متأكد من رغبتك في تصفير هذه السجلات الآن؟`;
  if (!confirm(confirmMsg)) return;
  const res = await (await fetch('/api/bio-logs-clear', { method: 'POST' })).json();
  alert(res.message);
}

async function openStudentsModal() {
  document.getElementById('studentsModal').classList.remove('hidden');
  studentsDbCache = await (await fetch('/api/students-db')).json();
  document.getElementById('studentsCountDisplay').textContent = studentsDbCache.length;
  renderStudentsTable(studentsDbCache);
}
function closeStudentsModal() { document.getElementById('studentsModal').classList.add('hidden'); }

function renderStudentsTable(list) {
  document.getElementById('studentsDbBody').innerHTML = list.map((s, idx) => {
    const isPresent = !s.status || ['حاضر', 'present', '1'].includes(s.status);
    const badge = isPresent ? '<span style="background:#dcfce7;color:#166534;padding:4px 10px;border-radius:999px;font-weight:bold;">✅ حاضر</span>' : '<span style="background:#fee2e2;color:#991b1b;padding:4px 10px;border-radius:999px;font-weight:bold;">❌ غائب</span>';
    return `<tr><td>${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.studentClass}</td><td>${s.idNumber}</td><td>${badge}</td><td><button class="btn neutral" onclick="toggleStudentPresence('${s.idNumber}')">تبديل الحالة</button></td></tr>`;
  }).join('');
}

function filterStudentsDb() {
  const q = document.getElementById('studentSearchInput').value.toLowerCase();
  renderStudentsTable(studentsDbCache.filter(s => (s.name && s.name.toLowerCase().includes(q)) || (s.studentClass && s.studentClass.toLowerCase().includes(q)) || (s.idNumber && s.idNumber.includes(q))));
}
async function toggleStudentPresence(idNumber) { await fetch('/api/toggle-student-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idNumber }) }); openStudentsModal(); }

function handleNoorCSVUpload(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    const lines = e.target.result.split(/\r?\n/).filter(l => l.trim());
    const students = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(/[,;\t]/).map(c => c.replace(/^"|"$/g, '').trim());
      const idCol = cols.find(c => /^\d{9,10}$/.test(c));
      if (idCol) { const textCols = cols.filter(c => c && c !== idCol && !/^\d+$/.test(c)); students.push({ name: textCols[0] || 'طالب', studentClass: textCols.slice(1).join(' - ') || 'عام', idNumber: idCol, status: 'حاضر', password: '' }); }
    }
    const res = await (await fetch('/api/import-noor-roster', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ students }) })).json();
    alert(res.message);
    if (res.success) openStudentsModal();
  };
  reader.readAsText(file, 'UTF-8');
}

async function openVisitorsModal() {
  document.getElementById('visitorsModal').classList.remove('hidden');
  visitorsDbCache = await (await fetch('/api/visitors-db')).json();
  document.getElementById('visitorsCountDisplay').textContent = visitorsDbCache.length;
  document.getElementById('visitorsDbBody').innerHTML = visitorsDbCache.map((v, i) => `<tr><td>${i + 1}</td><td><strong>${v.name}</strong></td><td>${v.idNumber}</td><td dir="ltr">${v.email || '-'}</td><td dir="ltr">${v.password || '-'}</td></tr>`).join('');
}
function closeVisitorsModal() { document.getElementById('visitorsModal').classList.add('hidden'); }
async function archiveVisitorsNow() { if (!confirm('هل انتهت دورة الاختبار وتريد أرشفة المختبرين الزوار وحذفهم؟')) return; const data = await (await fetch('/api/archive-visitors', { method: 'POST' })).json(); alert(`تمت أرشفة وحذف (${data.count}) مختبر زائر بنجاح!`); openVisitorsModal(); }
