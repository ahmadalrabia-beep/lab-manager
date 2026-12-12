const ws = new WebSocket(`ws://${window.location.host}`);
let focusedStudentId = null;
let isMutedAll = true;
let isWhitelistActive = false;
let allLogsCache = [];

fetch('/api/server-info')
  .then(res => res.json())
  .then(info => {
    document.getElementById('serverIpBadge').textContent = `IP: ${info.ip}`;
    document.getElementById('labSelect').value = info.labName || 'المعمل الأول';
    document.getElementById('teacherNameInput').value = info.teacherName || '';
  })
  .catch(() => {});

function saveTeacherProfile() {
  const labName = document.getElementById('labSelect').value;
  const teacherName = document.getElementById('teacherNameInput').value.trim() || 'معلم الحاسب';
  fetch('/api/server-config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ labName, teacherName })
  });
}
async function syncAlamthalNow() {
  try {
    const res = await fetch('/api/sync-alamthal', { method: 'POST' });
    const data = await res.json();
    if (data.success && data.count) {
      document.getElementById('rosterCount').textContent = data.count;
    }
    alert(data.message);
  } catch (e) {
    alert('حدث خطأ أثناء المزامنة مع الأمثل: ' + e.message);
  }
}

async function prepareUsbFlash() {
  try {
    const res = await fetch('/api/usb-drives');
    const data = await res.json();
    if (!data.drives || data.drives.length === 0) {
      alert('لم يتم العثور على أي فلاشة USB موصولة بالجهاز!');
      return;
    }
    const drive = data.drives[0];
    const shouldFormat = confirm(`تم اكتشاف الفلاشة (${drive}).\nهل تريد تهيئة الفلاشة (Format) أولاً قبل نسخ ملفات الإضافة؟\n(OK للتهيئة والنسخ، Cancel للنسخ المباشر)`);

    const prepRes = await fetch('/api/prepare-usb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drive, format: shouldFormat })
    });
    const prepData = await prepRes.json();
    alert(prepData.message);
  } catch (err) {
    alert('حدث خطأ: ' + err.message);
  }
}

ws.onopen = () => {
  document.getElementById('connectionStatus').textContent = 'متصل';
  ws.send(JSON.stringify({ type: 'register_teacher' }));
};

ws.onclose = () => {
  document.getElementById('connectionStatus').textContent = 'منقطع';
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if (data.type === 'student_list') {
    updateGrid(data.list);
  } 
  else if (data.type === 'student_screen') {
    const imgEl = document.getElementById(`screen-${data.id}`);
    if (imgEl && data.image) {
      imgEl.src = data.image;
    }
    if (focusedStudentId === data.id && data.image) {
      document.getElementById('focusImage').src = data.image;
    }
  }
  else if (data.type === 'violation_alert') {
    showViolationAlert(data.labName, data.pcName, data.studentName, data.url);
  }
};

function updateGrid(list) {
  const grid = document.getElementById('studentsGrid');
  document.getElementById('deviceCount').textContent = list.length;
  grid.innerHTML = '';

  list.forEach(student => {
    const card = document.createElement('div');
    card.className = 'card';
    card.onclick = () => openFocus(student.id, `${student.labName} - ${student.pcName}`, student.studentName);

    const displayStudent = student.studentClass
      ? `${student.studentName} (${student.studentClass})`
      : student.studentName;

    card.innerHTML = `
      <div class="card-header">
        <span>${student.labName} | ${student.pcName}</span>
        <span style="color:#10b981">● متصل</span>
      </div>
      <img id="screen-${student.id}" src="" alt="بانتظار الشاشة...">
      <div class="card-footer">${displayStudent}</div>
    `;
    grid.appendChild(card);
  });
}

function sendGlobalCommand(command) {
  const labFilter = document.getElementById('labSelect').value;
  ws.send(JSON.stringify({
    type: 'teacher_command',
    target: 'all',
    labFilter,
    command
  }));
}

function sendSingleCommand(action) {
  if (!focusedStudentId) return;
  ws.send(JSON.stringify({
    type: 'teacher_command',
    target: focusedStudentId,
    command: { action }
  }));
}

function sendUrl(isExamMode) {
  const url = document.getElementById('urlInput').value.trim();
  if (!url) {
    alert('يرجى إدخال الرابط أولاً');
    return;
  }
  if (isExamMode) {
    isWhitelistActive = true;
    document.getElementById('whitelistToggleBtn').textContent = '🛡️ الحصر: مفعل';
  }
  sendGlobalCommand({
    action: 'open_url',
    url: url,
    examMode: isExamMode
  });
}

function toggleGlobalMute() {
  isMutedAll = !isMutedAll;
  const btn = document.getElementById('muteToggleBtn');
  btn.textContent = isMutedAll ? '🔇 الصوت: مكتوم' : '🔊 الصوت: مسموح';
  sendGlobalCommand({ action: 'set_mute', mute: isMutedAll });
}

function toggleWhitelistMode() {
  isWhitelistActive = !isWhitelistActive;
  const url = document.getElementById('urlInput').value.trim();
  const btn = document.getElementById('whitelistToggleBtn');
  btn.textContent = isWhitelistActive ? '🛡️ الحصر: مفعل' : '🛡️ الحصر: معطل';
  sendGlobalCommand({ action: 'set_whitelist', enabled: isWhitelistActive, allowedUrl: url });
}

function resetBatch() {
  if (confirm('هل أنت متأكد من تصفير الجلسة ومسح بيانات الجلسة السابقة؟')) {
    sendGlobalCommand({ action: 'wipe_session' });
  }
}

function deepCleanAll() {
  if (confirm('تنبيه: سيتم حذف جميع الإضافات الغريبة والإشارات المرجعية وكلمات المرور وسجل التصفح. هل تريد المتابعة؟')) {
    sendGlobalCommand({ action: 'deep_clean' });
  }
}

function handleCSVUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const lines = e.target.result.split('\n').filter(line => line.trim() !== '');
    const roster = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      if (cols.length >= 2) {
        roster.push({
          name: cols[0].trim(),
          idNumber: cols[1].trim(),
          password: cols[2] ? cols[2].trim() : ''
        });
      }
    }
    document.getElementById('rosterCount').textContent = roster.length;
    ws.send(JSON.stringify({ type: 'upload_roster', roster }));
    alert(`تم تحميل بيانات ${roster.length} مختبر وإرسالها للأجهزة بنجاح.`);
  };
  reader.readAsText(file, 'UTF-8');
}

function openFocus(id, pcName, studentName) {
  focusedStudentId = id;
  document.getElementById('focusTitle').textContent = `${pcName} - ${studentName}`;
  const currentSrc = document.getElementById(`screen-${id}`).src;
  document.getElementById('focusImage').src = currentSrc;
  document.getElementById('focusModal').classList.remove('hidden');

  ws.send(JSON.stringify({
    type: 'teacher_command',
    target: id,
    command: { action: 'high_fps', enabled: true }
  }));
}

function closeFocus() {
  if (focusedStudentId) {
    ws.send(JSON.stringify({
      type: 'teacher_command',
      target: focusedStudentId,
      command: { action: 'high_fps', enabled: false }
    }));
  }
  focusedStudentId = null;
  document.getElementById('focusModal').classList.add('hidden');
}

function showViolationAlert(labName, pcName, studentName, url) {
  const banner = document.getElementById('alertBanner');
  banner.classList.remove('hidden');
  banner.innerHTML = `
    <span>⚠️ تنبيه مخالفة [${labName} - ${pcName}]: الطالب (${studentName}) حاول فتح موقع محظور: ${url}</span>
    <button class="btn danger" onclick="this.parentElement.classList.add('hidden')">إغلاق</button>
  `;
}

async function openLogsModal() {
  document.getElementById('logsModal').classList.remove('hidden');
  const res = await fetch('/api/logs');
  allLogsCache = await res.json();
  renderLogsTable(allLogsCache);
}

function closeLogsModal() {
  document.getElementById('logsModal').classList.add('hidden');
}

function renderLogsTable(logs) {
  const tbody = document.getElementById('logsTableBody');
  tbody.innerHTML = logs.map(l => `
    <tr>
      <td>${l.timestamp}</td>
      <td>${l.labName || '-'}</td>
      <td>${l.pcName || '-'}</td>
      <td><strong>${l.studentName || '-'}</strong></td>
      <td>${l.studentClass || '-'}</td>
      <td>${l.teacherName || '-'}</td>
      <td>${l.event || '-'}</td>
      <td dir="ltr" style="text-align:left;">${l.url || '-'}</td>
    </tr>
  `).join('');
}

function filterLogsTable() {
  const q = document.getElementById('logSearchInput').value.toLowerCase();
  const filtered = allLogsCache.filter(l =>
    (l.studentName && l.studentName.toLowerCase().includes(q)) ||
    (l.studentClass && l.studentClass.toLowerCase().includes(q)) ||
    (l.url && l.url.toLowerCase().includes(q)) ||
    (l.labName && l.labName.toLowerCase().includes(q))
  );
  renderLogsTable(filtered);
}

async function clearAllLogs() {
  if (confirm('هل أنت متأكد من مسح جميع سجلات النشاط المحفوظة؟')) {
    await fetch('/api/logs', { method: 'DELETE' });
    allLogsCache = [];
    renderLogsTable([]);
  }
}
