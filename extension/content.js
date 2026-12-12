let overlay = null;

function createOverlay(htmlContent) {
  removeOverlay();
  overlay = document.createElement('div');
  overlay.id = 'lab-manager-overlay';
  overlay.style.cssText = `
    position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
    background: #0f172a; color: white; z-index: 2147483647;
    display: flex; flex-direction: column; justify-content: center;
    align-items: center; font-family: Tahoma, sans-serif; direction: rtl;
  `;
  overlay.innerHTML = htmlContent;
  document.documentElement.appendChild(overlay);
}

function removeOverlay() {
  const existing = document.getElementById('lab-manager-overlay');
  if (existing) existing.remove();
  overlay = null;
}

function showCheckInScreen(roster = []) {
  let rosterOptions = '';
  if (roster && roster.length > 0) {
    rosterOptions = `
      <label style="margin-top:15px; display:block;">أو اختر اسمك من قائمة المختبرين:</label>
      <select id="lab-roster-select" style="width:100%; padding:10px; margin-top:5px; border-radius:5px; font-size:1rem;">
        <option value="">-- اختر اسم المختبر --</option>
        ${roster.map((r, idx) => `<option value="${idx}">${r.name} (${r.idNumber})</option>`).join('')}
      </select>
    `;
  }

  createOverlay(`
    <div style="background:#1e293b; padding:30px; border-radius:12px; width:400px; text-align:center; box-shadow:0 10px 25px rgba(0,0,0,0.5);">
      <h2 style="margin-top:0; color:#38bdf8;">مرحباً بك في معمل الحاسب</h2>
      <p style="color:#cbd5e1; font-size:0.9rem;">يرجى تسجيل اسمك لبدء الجلسة</p>
      <input type="text" id="lab-student-name" placeholder="اكتب اسمك الثلاثي هنا" style="width:100%; padding:10px; margin-top:10px; border-radius:5px; border:none; box-sizing:border-box; font-size:1rem;">
      ${rosterOptions}
      <button id="lab-checkin-btn" style="width:100%; padding:12px; margin-top:20px; background:#10b981; color:white; border:none; border-radius:5px; font-weight:bold; font-size:1rem; cursor:pointer;">بدء الاستخدام</button>
    </div>
  `);

  document.getElementById('lab-checkin-btn').onclick = () => {
    const selectEl = document.getElementById('lab-roster-select');
    const manualName = document.getElementById('lab-student-name').value.trim();

    if (selectEl && selectEl.value !== '') {
      const examinee = roster[parseInt(selectEl.value)];
      chrome.runtime.sendMessage({
        type: 'student_registered',
        studentName: `${examinee.name} - ${examinee.idNumber}`,
        examinee: examinee
      });
      removeOverlay();
      autoFillExamForm(examinee);
    } else if (manualName) {
      chrome.runtime.sendMessage({
        type: 'student_registered',
        studentName: manualName
      });
      removeOverlay();
    } else {
      alert('يرجى كتابة اسمك أو اختياره من القائمة');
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

chrome.storage.local.get(['studentName', 'examRoster', 'selectedExaminee'], (data) => {
  if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
    showCheckInScreen(data.examRoster || []);
  } else if (data.selectedExaminee) {
    autoFillExamForm(data.selectedExaminee);
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'lock') {
    createOverlay(`
      <h1 style="font-size:2.5rem; color:#f87171;">🔒 الشاشة مقفلة</h1>
      <p style="font-size:1.3rem; color:#e2e8f0;">${msg.message || 'يرجى الانتباه للمعلم'}</p>
    `);
  } 
  else if (msg.action === 'unlock') {
    chrome.storage.local.get(['studentName', 'examRoster'], (data) => {
      if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
        showCheckInScreen(data.examRoster || []);
      } else {
        removeOverlay();
      }
    });
  }
  else if (msg.action === 'roster_updated') {
    chrome.storage.local.get(['studentName'], (data) => {
      if (!data.studentName || data.studentName === 'بانتظار التسجيل') {
        showCheckInScreen(msg.roster);
      }
    });
  }
});
