let studentsDbCache = [];
let visitorsDbCache = [];

async function openStudentsModal() {
  document.getElementById('studentsModal').classList.remove('hidden');
  const res = await fetch('/api/students-db');
  studentsDbCache = await res.json();
  document.getElementById('studentsCountDisplay').textContent = studentsDbCache.length;
  renderStudentsTable(studentsDbCache);
}

function closeStudentsModal() { document.getElementById('studentsModal').classList.add('hidden'); }

function renderStudentsTable(list) {
  document.getElementById('studentsDbBody').innerHTML = list.map((s, idx) => {
    const isPresent = !s.status || ['حاضر', 'present', '1'].includes(s.status);
    const badge = isPresent
      ? '<span style="background:#dcfce7; color:#166534; padding:4px 10px; border-radius:999px; font-weight:bold;">✅ حاضر</span>'
      : '<span style="background:#fee2e2; color:#991b1b; padding:4px 10px; border-radius:999px; font-weight:bold;">❌ غائب</span>';
    return `<tr><td>${idx + 1}</td><td><strong>${s.name}</strong></td><td>${s.studentClass}</td><td>${s.idNumber}</td><td>${badge}</td><td><button class="btn neutral" onclick="toggleStudentPresence('${s.idNumber}')">تبديل الحالة</button></td></tr>`;
  }).join('');
}

function filterStudentsDb() {
  const q = document.getElementById('studentSearchInput').value.toLowerCase();
  renderStudentsTable(studentsDbCache.filter(s => (s.name && s.name.toLowerCase().includes(q)) || (s.studentClass && s.studentClass.toLowerCase().includes(q)) || (s.idNumber && s.idNumber.includes(q))));
}

async function toggleStudentPresence(idNumber) {
  await fetch('/api/toggle-student-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idNumber }) });
  openStudentsModal();
}

async function openVisitorsModal() {
  document.getElementById('visitorsModal').classList.remove('hidden');
  const res = await fetch('/api/visitors-db');
  visitorsDbCache = await res.json();
  document.getElementById('visitorsCountDisplay').textContent = visitorsDbCache.length;
  document.getElementById('visitorsDbBody').innerHTML = visitorsDbCache.map((v, idx) =>
    `<tr><td>${idx + 1}</td><td><strong>${v.name}</strong></td><td>${v.idNumber}</td><td>${v.password || '-'}</td></tr>`
  ).join('');
}

function closeVisitorsModal() { document.getElementById('visitorsModal').classList.add('hidden'); }

async function archiveVisitorsNow() {
  if (!confirm('هل انتهت دورة الاختبار وتريد أرشفة بيانات المختبرين الزوار وحذفهم من الأجهزة؟')) return;
  const res = await fetch('/api/archive-visitors', { method: 'POST' });
  const data = await res.json();
  alert(`تمت أرشفة وحذف (${data.count}) مختبر زائر بنجاح! بيانات طلاب المدرسة الدائمين لم تتأثر.`);
  openVisitorsModal();
}
