let overlay = null;

function createOverlay(htmlContent) {
  removeOverlay();
  overlay = document.createElement('div');
  overlay.id = 'lab-manager-overlay';
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    background: radial-gradient(circle at top right, #1e3a8a, #0f172a 60%, #020617);
    color: #f8fafc; z-index: 2147483647;
    display: flex; flex-direction: column; justify-content: center;
    align-items: center; font-family: 'Segoe UI', Tahoma, sans-serif; direction: rtl;
  `;
  overlay.innerHTML = htmlContent;
  document.documentElement.appendChild(overlay);
}

function removeOverlay() {
  const existing = document.getElementById('lab-manager-overlay');
  if (existing) existing.remove();
  overlay = null;
}

function showCheckInScreen(roster = [], teacherName = 'معلم الحاسب', labName = 'المعمل الأول', pcName = '') {
  let rosterSection = '';
  if (roster && roster.length > 0) {
    rosterSection = `
      <div style="margin-top: 16px; text-align: right;">
        <label style="font-size: 0.85rem; color: #93c5fd; font-weight: 600;">📋 أو اختر اسمك من قائمة المختبرين:</label>
        <select id="lab-roster-select" style="width: 100%; padding: 12px; margin-top: 6px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(15, 23, 42, 0.85); color: white; font-size: 0.95rem; outline: none;">
          <option value="">-- اختر اسم المختبر من القائمة --</option>
          ${roster.map((r, idx) => `<option value="${idx}">${r.name} (${r.idNumber})</option>`).join('')}
        </select>
      </div>
    `;
  }

  createOverlay(`
    <div style="
      background: rgba(30, 41, 59, 0.65);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(255, 255, 255, 0.15);
      padding: 36px 40px;
      border-radius: 20px;
      width: 460px;
      max-width: 92vw;
      text-align: center;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
    ">
      <div style="display: inline-flex; align-items: center; gap: 8px; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.3); color: #38bdf8; padding: 6px 16px; border-radius: 999px; font-size: 0.85rem; font-weight: bold; margin-bottom: 16px;">
        <span>🏫 ${labName}</span>
        ${pcName ? `<span>•</span><span>💻 ${pcName}</span>` : ''}
      </div>

      <h1 style="margin: 0 0 8px 0; font-size: 1.65rem; font-weight: 700; background: linear-gradient(to left, #ffffff, #93c5fd); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">
        مرحباً بك في معمل الحاسب
      </h1>
      <h2 style="margin: 0 0 18px 0; font-size: 1.15rem; color: #38bdf8; font-weight: 600;">
        في مدرسة دار الحكمة
      </h2>

      <div style="background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); padding: 10px 16px; border-radius: 12px; margin-bottom: 22px; font-size: 0.95rem; color: #6ee7b7;">
        👨‍🏫 المعلم المشرف حالياً: <strong id="activeTeacherDisplay" style="color: #ffffff;">${teacherName}</strong>
      </div>

      <div style="text-align: right;">
        <label style="font-size: 0.85rem; color: #cbd5e1; font-weight: 600;">👤 اسم الطالب الرباعي:</label>
        <input type="text" id="lab-student-name" placeholder="مثال: محمد أحمد عبدالله السالم" style="width: 100%; padding: 12px 14px; margin-top: 6px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(15, 23, 42, 0.8); color: white; box-sizing: border-box; font-size: 0.95rem; outline: none;">
      </div>

      <div style="text-align: right; margin-top: 14px;">
        <label style="font-size: 0.85rem; color: #cbd5e1; font-weight: 600;">🎓 الشعبة / الفصل:</label>
        <input type="text" id="lab-student-class" placeholder="مثال: أول ثانوي - شعبة 2" style="width: 100%; padding: 12px 14px; margin-top: 6px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.2); background: rgba(15, 23, 42, 0.8); color: white; box-sizing: border-box; font-size: 0.95rem; outline: none;">
      </div>

      ${rosterSection}

      <button id="lab-checkin-btn" style="
        width: 100%; padding: 14px; margin-top: 24px;
        background: linear-gradient(135deg, #2563eb, #3b82f6);
        color: white; border: none; border-radius: 12px;
        font-weight: bold; font-size: 1.05rem; cursor: pointer;
        box-shadow: 0 10px 15px -3px rgba(37, 99, 235, 0.4);
      ">🚀 تسجيل الدخول وبدء الجلسة</button>
    </div>
  `);

  document.getElementById('lab-checkin-btn').onclick = () => {
    const selectEl = document.getElementById('lab-roster-select');
    const manualName = document.getElementById('lab-student-name').value.trim();
    const studentClass = document.getElementById('lab-student-class').value.trim();

    if (selectEl && selectEl.value !== '') {
      const examinee = roster[parseInt(selectEl.value)];
      chrome.runtime.sendMessage({
        type: 'student_registered',
        studentName: `${examinee.name} (${examinee.idNumber})`,
        studentClass: 'اختبار مركزي',
        examinee: examinee
      });
      removeOverlay();
      autoFillExamForm(examinee);
    } else if (manualName && studentClass) {
      chrome.runtime.sendMessage({
        type: 'student_registered',
        studentName: manualName,
        studentClass: studentClass
      });
      removeOverlay();
    } else {
      alert('يرجى إدخال اسمك الرباعي والشعبة للمتابعة');
    }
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

chrome.storage.local.get(['studentName', 'examRoster', 'selectedExaminee', 'teacherName', 'labName', 'pcName'], (data) => {
  if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
    showCheckInScreen(data.examRoster || [], data.teacherName || 'معلم الحاسب', data.labName || 'المعمل الأول', data.pcName || '');
  } else if (data.selectedExaminee) {
    autoFillExamForm(data.selectedExaminee);
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'lock') {
    createOverlay(`
      <div style="background: rgba(30, 41, 59, 0.75); backdrop-filter: blur(20px); border: 1px solid rgba(248, 113, 113, 0.4); padding: 40px 50px; border-radius: 24px; text-align: center;">
        <div style="font-size: 4rem; margin-bottom: 10px;">🔒</div>
        <h1 style="font-size: 2.2rem; color: #f87171; margin: 0 0 10px 0;">الشاشة مقفلة من قبل المعلم</h1>
        <p style="font-size: 1.2rem; color: #e2e8f0; margin: 0;">${msg.message || 'يرجى الانتباه للشرح'}</p>
      </div>
    `);
  } 
  else if (msg.action === 'unlock') {
    chrome.storage.local.get(['studentName', 'examRoster', 'teacherName', 'labName', 'pcName'], (data) => {
      if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
        showCheckInScreen(data.examRoster || [], data.teacherName || 'معلم الحاسب', data.labName || 'المعمل الأول', data.pcName || '');
      } else {
        removeOverlay();
      }
    });
  }
  else if (msg.action === 'teacher_updated') {
    const el = document.getElementById('activeTeacherDisplay');
    if (el) el.textContent = msg.teacherName;
  }
  else if (msg.action === 'roster_updated') {
    chrome.storage.local.get(['studentName', 'teacherName', 'labName', 'pcName'], (data) => {
      if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
        showCheckInScreen(msg.roster, data.teacherName || 'معلم الحاسب', data.labName || 'المعمل الأول', data.pcName || '');
      }
    });
  }
});
