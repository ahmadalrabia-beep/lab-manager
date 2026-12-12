let currentRoster = [], handRaised = false, timerInterval = null;

function setupStudentFloatingTools() {
  injectStudentToolbar(() => {
    handRaised = !handRaised;
    const btn = document.getElementById('lab-hand-btn');
    btn.textContent = handRaised ? '✋ تم الطلب' : '🙋‍♂️ مساعدة';
    btn.style.background = handRaised ? '#d97706' : '#0284c7';
    chrome.runtime.sendMessage({ type: 'raise_hand_toggle', raised: handRaised });
  }, (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => chrome.runtime.sendMessage({ type: 'submit_work_request', fileName: file.name, fileData: ev.target.result }, (res) => alert(res?.success ? '✅ تم تسليم عملك إلى مجلد المعلم!' : '❌ فشل التسليم'));
    reader.readAsDataURL(file);
  }, () => {
    const issue = prompt('اكتب وصف العطل في هذا الجهاز (مثال: الفأرة لا تعمل، الكيبورد، الإنترنت بطيء):');
    if (issue && issue.trim()) { chrome.runtime.sendMessage({ type: 'report_issue_send', issue: issue.trim() }); alert('🛠️ تم إرسال بلاغ العطل إلى مسؤول المعمل!'); }
  });
}

function startCountdown(seconds) {
  if (timerInterval) clearInterval(timerInterval);
  const pill = document.getElementById('lab-timer-pill'), txt = document.getElementById('lab-timer-text');
  if (!pill || !txt || seconds <= 0) { if (pill) pill.style.display = 'none'; return; }
  pill.style.display = 'block';
  let rem = seconds;
  timerInterval = setInterval(() => {
    txt.textContent = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    if (rem <= 0) { clearInterval(timerInterval); createLabOverlay(renderLockCard('⏰ انتهى وقت الاختبار المحدد!')); }
    rem--;
  }, 1000);
}

function showCheckInScreen(roster = [], teacherName = 'معلم الحاسب', labName = 'المعمل الأول', pcName = '') {
  currentRoster = roster || [];
  const uniqueClasses = [...new Set(currentRoster.map(s => s.studentClass))].sort();
  const classOptions = uniqueClasses.length > 0 ? uniqueClasses.map(c => `<option value="${c}">${c}</option>`).join('') : '<option value="" disabled>بانتظار تحميل كشف الطلاب...</option>';
  createLabOverlay(renderCheckInCard(classOptions, teacherName, labName, pcName));

  const classSelect = document.getElementById('lab-class-select'), studentSelect = document.getElementById('lab-student-select');
  classSelect.onchange = () => {
    const sc = classSelect.value;
    if (!sc) { studentSelect.innerHTML = '<option value="">-- اختر الشعبة أولاً --</option>'; studentSelect.disabled = true; return; }
    const filtered = currentRoster.filter(s => s.studentClass === sc).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    studentSelect.innerHTML = '<option value="">-- اختر اسمك --</option>' + filtered.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
    studentSelect.disabled = false;
  };

  document.getElementById('lab-checkin-btn').onclick = () => {
    const studentId = studentSelect.value, civilId = document.getElementById('lab-civil-id').value.trim(), err = document.getElementById('lab-login-error');
    if (!studentId || !civilId) { err.textContent = '⚠️ يرجى اختيار الشعبة واسمك وإدخال السجل المدني.'; return; }
    err.style.color = '#38bdf8'; err.textContent = '⏳ جاري التحقق...';
    chrome.runtime.sendMessage({ type: 'verify_student_request', studentId, civilId }, (res) => {
      if (res && res.success) { removeLabOverlay(); setupStudentFloatingTools(); }
      else { err.style.color = '#f87171'; err.textContent = '❌ ' + (res ? res.message : 'فشل التحقق'); }
    });
  };
}

chrome.storage.local.get(['studentName', 'examRoster', 'teacherName', 'labName', 'pcName'], (d) => {
  if (!d.studentName || d.studentName === 'بانتظار التسجيل') showCheckInScreen(d.examRoster || [], d.teacherName, d.labName, d.pcName);
  else setupStudentFloatingTools();
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'lock') createLabOverlay(renderLockCard(msg.message));
  else if (msg.action === 'standby') createLabOverlay(renderStandbyCard());
  else if (msg.action === 'unlock') chrome.storage.local.get(['studentName', 'examRoster', 'teacherName', 'labName', 'pcName'], (d) => (!d.studentName || d.studentName === 'بانتظار التسجيل') ? showCheckInScreen(d.examRoster || [], d.teacherName, d.labName, d.pcName) : (removeLabOverlay(), setupStudentFloatingTools()));
  else if (msg.action === 'teacher_broadcast') updateTeacherBroadcastOverlay(msg.image, false);
  else if (msg.action === 'whiteboard_update') updateTeacherBroadcastOverlay(msg.image, true);
  else if (msg.action === 'start_timer') { setupStudentFloatingTools(); startCountdown(msg.seconds); }
  else if (msg.action === 'whisper_msg') alert(`📩 رسالة خاصة من المعلم:\n\n${msg.text}`);
  else if (msg.action === 'start_poll') showStudentPollModal(msg.question, msg.options, (ans) => chrome.runtime.sendMessage({ type: 'poll_answer_send', answer: ans }));
  else if (msg.action === 'teacher_updated') { const el = document.getElementById('activeTeacherDisplay'); if (el) el.textContent = msg.teacherName; }
  else if (msg.action === 'roster_updated') chrome.storage.local.get(['studentName', 'teacherName', 'labName', 'pcName'], (d) => (!d.studentName || d.studentName === 'بانتظار التسجيل') && showCheckInScreen(msg.roster, d.teacherName, d.labName, d.pcName));
});
