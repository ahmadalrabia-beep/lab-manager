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
      <div style="text-align:right;">
        <label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">1️⃣ اختر الشعبة / الفصل:</label>
        <select id="lab-class-select" style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;">
          <option value="">-- اختر شعبتك أولاً --</option>${classOptions}
        </select>
      </div>
      <div style="text-align:right;margin-top:12px;">
        <label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">2️⃣ اختر اسمك من قائمة الحاضرين:</label>
        <select id="lab-student-select" disabled style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;">
          <option value="">-- اختر الشعبة أولاً لعرض الأسماء --</option>
        </select>
      </div>
      <div style="text-align:right;margin-top:12px;">
        <label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">3️⃣ رقم السجل المدني (للتحقق من الهوية):</label>
        <input type="password" id="lab-civil-id" inputmode="numeric" placeholder="أدخل رقم السجل المدني الخاص بك" style="width:100%;padding:11px 14px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;box-sizing:border-box;font-size:1rem;">
      </div>
      <div id="lab-login-error" style="color:#f87171;font-size:0.88rem;font-weight:bold;margin-top:10px;min-height:20px;"></div>
      <button id="lab-checkin-btn" style="width:100%;padding:13px;margin-top:6px;background:linear-gradient(135deg,#2563eb,#3b82f6);color:white;border:none;border-radius:12px;font-weight:bold;font-size:1.05rem;cursor:pointer;">🔐 تحقق وابدأ الجلسة</button>
    </div>`;
}

function renderLockCard(message) {
  return `<div style="background:rgba(30,41,59,0.75);backdrop-filter:blur(20px);border:1px solid rgba(248,113,113,0.4);padding:40px 50px;border-radius:24px;text-align:center;"><div style="font-size:4rem;margin-bottom:10px;">🔒</div><h1 style="font-size:2.2rem;color:#f87171;margin:0 0 10px 0;">الشاشة مقفلة من قبل المعلم</h1><p style="font-size:1.2rem;color:#e2e8f0;margin:0;">${message || 'يرجى الانتباه للشرح'}</p></div>`;
}

function updateTeacherBroadcastOverlay(imageData) {
  let box = document.getElementById('lab-broadcast-overlay');
  if (!imageData) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'lab-broadcast-overlay';
    box.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:#020617;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Tahoma,sans-serif;direction:rtl;';
    box.innerHTML = '<div style="background:#1e293b;color:#38bdf8;padding:8px 20px;border-radius:999px;margin-bottom:10px;font-weight:bold;">📺 بث مباشر لشاشة المعلم — يرجى المتابعة</div><img id="lab-broadcast-img" style="max-width:96vw;max-height:88vh;border-radius:12px;border:2px solid #38bdf8;box-shadow:0 10px 30px rgba(0,0,0,0.8);">';
    document.documentElement.appendChild(box);
  }
  document.getElementById('lab-broadcast-img').src = imageData;
}

function injectStudentToolbar(onRaiseHandClick) {
  if (document.getElementById('lab-floating-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'lab-floating-bar';
  bar.style.cssText = 'position:fixed;bottom:16px;left:16px;z-index:2147483645;display:flex;gap:8px;align-items:center;font-family:Tahoma,sans-serif;direction:rtl;';
  bar.innerHTML = `<div id="lab-timer-pill" style="display:none;background:#dc2626;color:white;padding:10px 16px;border-radius:999px;font-weight:bold;box-shadow:0 4px 12px rgba(0,0,0,0.4);">⏱️ <span id="lab-timer-text">00:00</span></div><button id="lab-hand-btn" style="background:linear-gradient(135deg,#0284c7,#38bdf8);color:white;border:none;padding:10px 18px;border-radius:999px;font-weight:bold;cursor:pointer;box-shadow:0 4px 15px rgba(2,132,199,0.45);font-size:0.9rem;">🙋‍♂️ طلب مساعدة المعلم</button>`;
  document.documentElement.appendChild(bar);
  document.getElementById('lab-hand-btn').onclick = onRaiseHandClick;
}
