let currentRoster = [];

function showCheckInScreen(roster = [], teacherName = 'معلم الحاسب', labName = 'المعمل الأول', pcName = '') {
  currentRoster = roster || [];
  const uniqueClasses = [...new Set(currentRoster.map(s => s.studentClass))].sort();
  const classOptions = uniqueClasses.length > 0
    ? uniqueClasses.map(c => `<option value="${c}">${c}</option>`).join('')
    : '<option value="" disabled>بانتظار تحميل كشف الطلاب والحضور من المعلم...</option>';

  createLabOverlay(renderCheckInCard(classOptions, teacherName, labName, pcName));

  const classSelect = document.getElementById('lab-class-select');
  const studentSelect = document.getElementById('lab-student-select');

  classSelect.onchange = () => {
    const selectedClass = classSelect.value;
    if (!selectedClass) {
      studentSelect.innerHTML = '<option value="">-- اختر الشعبة أولاً لعرض الأسماء --</option>';
      studentSelect.disabled = true;
      return;
    }
    const filtered = currentRoster
      .filter(s => s.studentClass === selectedClass)
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    studentSelect.innerHTML = '<option value="">-- اختر اسمك من القائمة --</option>' +
      filtered.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    studentSelect.disabled = false;
  };

  document.getElementById('lab-checkin-btn').onclick = () => {
    const studentId = studentSelect.value;
    const civilId = document.getElementById('lab-civil-id').value.trim();
    const errorBox = document.getElementById('lab-login-error');

    if (!studentId || !civilId) {
      errorBox.textContent = '⚠️ يرجى اختيار الشعبة واسمك وإدخال السجل المدني.';
      return;
    }
    errorBox.style.color = '#38bdf8';
    errorBox.textContent = '⏳ جاري التحقق من السجل المدني والحضور...';

    chrome.runtime.sendMessage({ type: 'verify_student_request', studentId, civilId }, (res) => {
      if (res && res.success) {
        removeLabOverlay();
        autoFillExamForm(res.student);
      } else {
        errorBox.style.color = '#f87171';
        errorBox.textContent = '❌ ' + (res ? res.message : 'فشل التحقق');
      }
    });
  };
}

function autoFillExamForm(examinee) {
  if (!examinee) return;
  setTimeout(() => {
    const inputs = document.querySelectorAll('input[type="text"], input[type="number"], input[type="email"]');
    const passInputs = document.querySelectorAll('input[type="password"]');
    if (inputs.length > 0 && examinee.idNumber) {
      inputs[0].value = examinee.idNumber;
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (passInputs.length > 0 && examinee.password) {
      passInputs[0].value = examinee.password;
      passInputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, 1500);
}

chrome.storage.local.get(['studentName', 'examRoster', 'selectedExaminee', 'teacherName', 'labName', 'pcName'], (d) => {
  if (!d.studentName || d.studentName === 'بانتظار التسجيل') showCheckInScreen(d.examRoster || [], d.teacherName, d.labName, d.pcName);
  else if (d.selectedExaminee) autoFillExamForm(d.selectedExaminee);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'lock') createLabOverlay(renderLockCard(msg.message));
  else if (msg.action === 'unlock') {
    chrome.storage.local.get(['studentName', 'examRoster', 'teacherName', 'labName', 'pcName'], (d) => {
      if (!d.studentName || d.studentName === 'بانتظار التسجيل') showCheckInScreen(d.examRoster || [], d.teacherName, d.labName, d.pcName);
      else removeLabOverlay();
    });
  } else if (msg.action === 'teacher_updated') {
    const el = document.getElementById('activeTeacherDisplay');
    if (el) el.textContent = msg.teacherName;
  } else if (msg.action === 'roster_updated') {
    chrome.storage.local.get(['studentName', 'teacherName', 'labName', 'pcName'], (d) => {
      if (!d.studentName || d.studentName === 'بانتظار التسجيل') showCheckInScreen(msg.roster, d.teacherName, d.labName, d.pcName);
    });
  }
});
