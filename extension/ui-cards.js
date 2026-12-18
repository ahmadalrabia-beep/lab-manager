function renderCheckInCard(classOptions, teacherName, labName, pcName, isVisitorMode = false) {
  const studentFields = isVisitorMode ? '' : `
    <div style="text-align:right;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">1️⃣ اختر الشعبة / الفصل:</label>
      <select id="lab-class-select" style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;"><option value="">-- اختر شعبتك أولاً --</option>${classOptions}</select>
    </div>
    <div style="text-align:right;margin-top:12px;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">2️⃣ اختر اسمك من قائمة الحاضرين:</label>
      <select id="lab-student-select" disabled style="width:100%;padding:11px;margin-top:5px;border-radius:10px;border:1px solid rgba(255,255,255,0.2);background:rgba(15,23,42,0.85);color:white;font-size:0.95rem;"><option value="">-- اختر الشعبة أولاً --</option></select>
    </div>`;

  const titleMain = isVisitorMode ? 'أهلاً بك ضيفنا العزيز في مركز الاختبارات' : 'مرحباً بك في معمل الحاسب';
  const idLabel = isVisitorMode ? '🪪 أدخل رقم السجل المدني الخاص بك لعرض بيانات الاختبار:' : '3️⃣ رقم السجل المدني:';

  return `
    <div style="background:rgba(30,41,59,0.82);backdrop-filter:blur(22px);border:1px solid rgba(255,255,255,0.18);padding:32px 36px;border-radius:22px;width:470px;max-width:92vw;text-align:center;box-shadow:0 25px 50px rgba(0,0,0,0.65);">
      <div style="display:inline-flex;align-items:center;gap:8px;background:rgba(56,189,248,0.15);border:1px solid rgba(56,189,248,0.3);color:#38bdf8;padding:6px 16px;border-radius:999px;font-size:0.85rem;font-weight:bold;margin-bottom:12px;">
        <span>🏫 ${labName}</span>${pcName ? `<span>• 💻 ${pcName}</span>` : ''}
      </div>
      <h1 style="margin:0 0 6px 0;font-size:1.5rem;font-weight:700;color:#ffffff;">${titleMain}</h1>
      <h2 style="margin:0 0 14px 0;font-size:1.1rem;color:#38bdf8;font-weight:600;">ثانوية دار الحكمة</h2>
      <div style="background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.3);padding:10px 16px;border-radius:12px;margin-bottom:16px;font-size:0.92rem;color:#6ee7b7;">
        👨‍🏫 المشرف المسؤول: <strong id="activeTeacherDisplay" style="color:#ffffff;">${teacherName}</strong>
      </div>
      ${studentFields}
      <div style="text-align:right;margin-top:12px;"><label style="font-size:0.88rem;color:#cbd5e1;font-weight:600;">${idLabel}</label>
        <input type="text" id="lab-civil-id" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" inputmode="numeric" placeholder="أدخل رقم السجل المدني" style="width:100%;padding:12px 14px;margin-top:6px;border-radius:10px;border:1px solid rgba(255,255,255,0.25);background:rgba(15,23,42,0.9);color:white;box-sizing:border-box;font-size:1.05rem;-webkit-text-security:disc;">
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
