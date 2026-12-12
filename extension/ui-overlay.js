function createLabOverlay(htmlContent) {
  removeLabOverlay();
  const overlay = document.createElement('div');
  overlay.id = 'lab-manager-overlay';
  overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:radial-gradient(circle at top right,#1e3a8a,#0f172a 60%,#020617);color:#f8fafc;z-index:2147483647;display:flex;flex-direction:column;justify-content:center;align-items:center;font-family:"Segoe UI",Tahoma,sans-serif;direction:rtl;';
  overlay.innerHTML = htmlContent;
  document.documentElement.appendChild(overlay);
}

function removeLabOverlay() {
  const existing = document.getElementById('lab-manager-overlay');
  if (existing) existing.remove();
}

function renderCheckInCard(classOptions, teacherName, labName, pcName) {
  return `
    <div style="background:rgba(30,41,59,0.75);backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,0.16);padding:32px 36px;border-radius:22px;width:470px;max-width:92vw;text-align:center;box-shadow:0 25px 50px rgba(0,0,0,0.65);">
      <div style="display:inline-flex;align-items:center;gap:8px;background:rgba(56,189,248,0.15);border:1px solid rgba(56,189,248,0.3);color:#38bdf8;padding:6px 16px;border-radius:999px;font-size:0.85rem;font-weight:bold;margin-bottom:12px;">
        <span>🏫 ${labName}</span>${pcName ? `<span>• 💻 ${pcName}</span>` : ''}
      </div>
      <h1 style="margin:0 0 6px 0;font-size:1.6rem;font-weight:700;color:#ffffff;">مرحباً بك في معمل الحاسب</h1>
      <h2 style="margin:0 0 14px 0;font-size:1.15rem;color:#38bdf8;font-weight:600;">في مدرسة دار الحكمة</h2>
      <div style="background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.3);padding:10px 16px;border-radius:12px;margin-bottom:16px;font-size:0.95rem;color:#6ee7b7;">
        👨‍🏫 المعلم المشرف حالياً: <strong id="activeTeacherDisplay" style="color:#ffffff;">${teacherName}</strong>
      </div>
      <div style="text-align:right;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">1️⃣ اختر الشعبة / الفصل:</label>
        <select id="lab-class-select" style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;"><option value="">-- اختر شعبتك أولاً --</option>${classOptions}</select>
      </div>
      <div style="text-align:right;margin-top:12px;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">2️⃣ اختر اسمك من قائمة الحاضرين:</label>
        <select id="lab-student-select" disabled style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;"><option value="">-- اختر الشعبة أولاً --</option></select>
      </div>
      <div style="text-align:right;margin-top:12px;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">3️⃣ رقم السجل المدني:</label>
        <input type="password" id="lab-civil-id" inputmode="numeric" placeholder="أدخل رقم السجل المدني" style="width:100%;padding:11px 14px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;box-sizing:border-box;font-size:1rem;">
      </div>
      <div id="lab-login-error" style="color:#f87171;font-size:0.88rem;font-weight:bold;margin-top:10px;min-height:20px;"></div>
      <button id="lab-checkin-btn" style="width:100%;padding:13px;margin-top:6px;background:linear-gradient(135deg,#2563eb,#3b82f6);color:white;border:none;border-radius:12px;font-weight:bold;font-size:1.05rem;cursor:pointer;">🔐 تحقق وابدأ الجلسة</button>
    </div>`;
}

function renderLockCard(message) {
  return `<div style="background:rgba(30,41,59,0.75);backdrop-filter:blur(20px);border:1px solid rgba(248,113,113,0.4);padding:40px 50px;border-radius:24px;text-align:center;"><div style="font-size:4rem;margin-bottom:10px;">🔒</div><h1 style="font-size:2.2rem;color:#f87171;margin:0 0 10px 0;">الشاشة مقفلة من قبل المعلم</h1><p style="font-size:1.2rem;color:#e2e8f0;margin:0;">${message || 'يرجى الانتباه للشرح'}</p></div>`;
}

function renderStandbyCard() {
  return `<div style="text-align:center;max-width:650px;padding:40px;"><div style="font-size:4.5rem;margin-bottom:16px;">🏫</div><h1 style="font-size:2.4rem;color:#38bdf8;margin:0 0 12px 0;">ثانوية دار الحكمة</h1><p style="font-size:1.3rem;color:#cbd5e1;line-height:1.8;">«العلم يبني بيوتاً لا عماد لها، والجهل يهدم بيت العز والكرم»</p><small style="color:#64748b;display:block;margin-top:20px;">الجهاز في وضع الاستعداد — بانتظار بدء الحصة</small></div>`;
}

function updateTeacherBroadcastOverlay(imageData, isWhiteboard = false) {
  const id = isWhiteboard ? 'lab-whiteboard-pip' : 'lab-broadcast-overlay';
  let box = document.getElementById(id);
  if (!imageData) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('div'); box.id = id;
    box.style.cssText = isWhiteboard ? 'position:fixed;top:16px;left:16px;width:420px;background:#ffffff;border:3px solid #2563eb;border-radius:14px;z-index:2147483645;box-shadow:0 15px 35px rgba(0,0,0,0.4);overflow:hidden;direction:rtl;' : 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:#020617;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;direction:rtl;';
    box.innerHTML = isWhiteboard ? '<div style="background:#2563eb;color:white;padding:6px 12px;font-size:0.85rem;font-weight:bold;display:flex;justify-content:space-between;"><span>✏️ سبورة المعلم التفاعلية</span><button onclick="this.parentElement.parentElement.remove()" style="background:none;border:none;color:white;cursor:pointer;">✖</button></div><img id="lab-wb-img" style="width:100%;display:block;">' : '<div style="background:#1e293b;color:#38bdf8;padding:8px 20px;border-radius:999px;margin-bottom:10px;font-weight:bold;">📺 بث مباشر لشاشة المعلم</div><img id="lab-broadcast-img" style="max-width:96vw;max-height:88vh;border-radius:12px;border:2px solid #38bdf8;">';
    document.documentElement.appendChild(box);
  }
  document.getElementById(isWhiteboard ? 'lab-wb-img' : 'lab-broadcast-img').src = imageData;
}

function injectStudentToolbar(onRaiseHandClick, onFileSubmit, onReportIssue) {
  if (document.getElementById('lab-floating-bar')) return;
  const bar = document.createElement('div'); bar.id = 'lab-floating-bar';
  bar.style.cssText = 'position:fixed;bottom:14px;left:14px;z-index:2147483645;display:flex;gap:6px;align-items:center;font-family:Tahoma,sans-serif;direction:rtl;';
  bar.innerHTML = `<div id="lab-timer-pill" style="display:none;background:#dc2626;color:white;padding:8px 14px;border-radius:999px;font-weight:bold;">⏱️ <span id="lab-timer-text">00:00</span></div><label style="background:#059669;color:white;padding:8px 14px;border-radius:999px;font-weight:bold;cursor:pointer;font-size:0.85rem;">📤 تسليم عملي<input type="file" id="lab-work-upload" style="display:none;"></label><button id="lab-hand-btn" style="background:#0284c7;color:white;border:none;padding:8px 14px;border-radius:999px;font-weight:bold;cursor:pointer;font-size:0.85rem;">🙋‍♂️ مساعدة</button><button id="lab-issue-btn" style="background:#d97706;color:white;border:none;padding:8px 14px;border-radius:999px;font-weight:bold;cursor:pointer;font-size:0.85rem;">🛠️ عطل</button>`;
  document.documentElement.appendChild(bar);
  document.getElementById('lab-hand-btn').onclick = onRaiseHandClick;
  document.getElementById('lab-work-upload').onchange = onFileSubmit;
  document.getElementById('lab-issue-btn').onclick = onReportIssue;
}

function showStudentPollModal(question, options, onAnswer) {
  const modal = document.createElement('div'); modal.id = 'lab-poll-box';
  modal.style.cssText = 'position:fixed;top:20px;right:20px;width:340px;background:#1e293b;color:white;border:2px solid #38bdf8;border-radius:16px;padding:20px;z-index:2147483646;font-family:Tahoma,sans-serif;direction:rtl;box-shadow:0 15px 35px rgba(0,0,0,0.6);';
  modal.innerHTML = `<h3 style="margin:0 0 12px 0;color:#38bdf8;font-size:1rem;">📊 سؤال سريع من المعلم:</h3><p style="margin:0 0 14px 0;font-weight:bold;">${question}</p><div style="display:flex;flex-direction:column;gap:8px;">${options.map(o => `<button class="poll-opt-btn" data-val="${o}" style="padding:10px;border:none;border-radius:8px;background:#334155;color:white;font-weight:bold;cursor:pointer;text-align:right;">${o}</button>`).join('')}</div>`;
  document.documentElement.appendChild(modal);
  modal.querySelectorAll('.poll-opt-btn').forEach(b => b.onclick = () => { onAnswer(b.dataset.val); modal.remove(); });
}
