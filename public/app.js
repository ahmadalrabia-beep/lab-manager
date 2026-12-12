const ws = new WebSocket(`ws://${window.location.host}`);
let focusedStudentId = null;
let isMutedAll = true;
let isWhitelistActive = false;

fetch('/api/server-info')
  .then(res => res.json())
  .then(info => {
    document.getElementById('serverIpBadge').textContent = `IP المعلم: ${info.ip}`;
  })
  .catch(() => {});

async function prepareUsbFlash() {
  try {
    const res = await fetch('/api/usb-drives');
    const data = await res.json();
    if (!data.drives || data.drives.length === 0) {
      alert('لم يتم العثور على أي فلاشة USB موصولة بالجهاز! يرجى توصيل الفلاشة والمحاولة مرة أخرى.');
      return;
    }
    const drive = data.drives[0];
    const shouldFormat = confirm(`تم اكتشاف الفلاشة (${drive}).\nهل تريد تهيئة الفلاشة (Format) أولاً قبل نسخ ملفات الإضافة؟\n(اضغط OK للتهيئة والنسخ، أو Cancel للنسخ المباشر بدون مسح الملفات)`);

    const prepRes = await fetch('/api/prepare-usb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ drive, format: shouldFormat })
    });
    const prepData = await prepRes.json();
    alert(prepData.message);
  } catch (err) {
    alert('حدث خطأ أثناء التواصل مع الفلاشة: ' + err.message);
  }
}

ws.onopen = () => {
  document.getElementById('connectionStatus').textContent = 'متصل بالسيرفر';
  document.getElementById('connectionStatus').style.backgroundColor = '#10b981';
  ws.send(JSON.stringify({ type: 'register_teacher' }));
};

ws.onclose = () => {
  document.getElementById('connectionStatus').textContent = 'انقطع الاتصال';
  document.getElementById('connectionStatus').style.backgroundColor = '#ef4444';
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
    showViolationAlert(data.pcName, data.studentName, data.url);
  }
};

function updateGrid(list) {
  const grid = document.getElementById('studentsGrid');
  document.getElementById('deviceCount').textContent = list.length;
  grid.innerHTML = '';

  list.forEach(student => {
    const card = document.createElement('div');
    card.className = 'card';
    card.onclick = () => openFocus(student.id, student.pcName, student.studentName);

    card.innerHTML = `
      <div class="card-header">
        <span>${student.pcName}</span>
        <span style="color:#10b981">● متصل</span>
      </div>
      <img id="screen-${student.id}" src="" alt="بانتظار الشاشة...">
      <div class="card-footer">${student.studentName}</div>
    `;
    grid.appendChild(card);
  });
}

function sendGlobalCommand(command) {
  ws.send(JSON.stringify({
    type: 'teacher_command',
    target: 'all',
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
    document.getElementById('whitelistToggleBtn').textContent = 'وضع الحصر: مفعل';
    document.getElementById('whitelistToggleBtn').style.backgroundColor = '#8b5cf6';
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
  btn.textContent = isMutedAll ? 'الصوت: مكتوم للجميع' : 'الصوت: مسموح للجميع';
  btn.style.backgroundColor = isMutedAll ? '#64748b' : '#10b981';
  sendGlobalCommand({ action: 'set_mute', mute: isMutedAll });
}

function toggleWhitelistMode() {
  isWhitelistActive = !isWhitelistActive;
  const url = document.getElementById('urlInput').value.trim();
  const btn = document.getElementById('whitelistToggleBtn');
  btn.textContent = isWhitelistActive ? 'وضع الحصر: مفعل' : 'وضع الحصر: معطل';
  btn.style.backgroundColor = isWhitelistActive ? '#8b5cf6' : '#64748b';
  sendGlobalCommand({ action: 'set_whitelist', enabled: isWhitelistActive, allowedUrl: url });
}

function resetBatch() {
  if (confirm('هل أنت متأكد من تصفير جميع الأجهزة ومسح بيانات الجلسة السابقة للدفعة الجديدة؟')) {
    sendGlobalCommand({ action: 'wipe_session' });
  }
}

function deepCleanAll() {
  if (confirm('تنبيه: سيتم حذف جميع الإضافات الغريبة والإشارات المرجعية وكلمات المرور وسجل التصفح من جميع أجهزة المعمل. هل تريد المتابعة؟')) {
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

function showViolationAlert(pcName, studentName, url) {
  const banner = document.getElementById('alertBanner');
  banner.classList.remove('hidden');
  banner.innerHTML = `
    <span>⚠️ تنبيه مخالفة: الجهاز (${pcName}) - الطالب (${studentName}) حاول فتح موقع محظور: ${url}</span>
    <button onclick="this.parentElement.classList.add('hidden')">إغلاق التنبيه</button>
  `;
}
