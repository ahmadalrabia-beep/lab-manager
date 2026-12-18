function showVisitorFloatingCard(visitor, onFinishExam) {
  if (!visitor || document.getElementById('visitor-cred-widget')) return;

  const widget = document.createElement('div');
  widget.id = 'visitor-cred-widget';
  widget.style.cssText = 'position:fixed;top:16px;right:16px;width:330px;background:#ffffff;border:2px solid #0284c7;border-radius:16px;z-index:2147483646;font-family:Tahoma,sans-serif;direction:rtl;box-shadow:0 15px 35px rgba(0,0,0,0.28);overflow:hidden;color:#0f172a;';

  const makeRow = (label, val) => !val ? '' : `
    <div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;padding:7px 10px;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:6px;">
      <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:215px;">
        <small style="color:#64748b;display:block;font-size:0.72rem;">${label}</small>
        <strong style="font-size:0.86rem;user-select:all;" dir="auto">${val}</strong>
      </div>
      <button class="v-copy-btn" data-copy="${val}" style="background:#e0f2fe;color:#0369a1;border:none;border-radius:6px;padding:5px 10px;font-weight:bold;font-size:0.78rem;cursor:pointer;">نسخ</button>
    </div>`;

  widget.innerHTML = `
    <div style="background:linear-gradient(135deg,#0284c7,#2563eb);color:white;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;">
      <span style="font-weight:bold;font-size:0.9rem;">🪪 بيانات دخول الاختبار</span>
      <button id="v-min-btn" style="background:rgba(255,255,255,0.22);border:none;color:white;border-radius:6px;padding:3px 10px;font-weight:bold;cursor:pointer;font-size:0.8rem;">➖ تصغير</button>
    </div>
    <div id="v-card-body" style="padding:12px;">
      ${makeRow('اسم المختبر', visitor.name)}
      ${makeRow('رقم السجل المدني', visitor.idNumber)}
      ${makeRow('البريد الإلكتروني الرسمي', visitor.email)}
      ${makeRow('كلمة المرور', visitor.password)}
      <button id="v-finish-btn" style="width:100%;margin-top:6px;padding:9px;background:#fee2e2;color:#b91c1c;border:1px solid #fecaca;border-radius:8px;font-weight:bold;font-size:0.84rem;cursor:pointer;">🏁 إنهاء الاختبار ومسح البيانات</button>
    </div>`;

  const miniPill = document.createElement('button');
  miniPill.id = 'visitor-mini-pill';
  miniPill.textContent = '🪪 بياناتي';
  miniPill.style.cssText = 'display:none;position:fixed;top:14px;right:14px;background:linear-gradient(135deg,#0284c7,#2563eb);color:white;border:2px solid white;border-radius:999px;padding:8px 16px;font-family:Tahoma,sans-serif;font-weight:bold;font-size:0.85rem;z-index:2147483646;cursor:pointer;box-shadow:0 6px 18px rgba(2,132,199,0.45);';

  document.documentElement.appendChild(widget);
  document.documentElement.appendChild(miniPill);

  widget.querySelectorAll('.v-copy-btn').forEach(btn => {
    btn.onclick = () => {
      navigator.clipboard.writeText(btn.dataset.copy);
      const old = btn.textContent;
      btn.textContent = '✅ تم';
      btn.style.background = '#dcfce7'; btn.style.color = '#15803d';
      setTimeout(() => { btn.textContent = old; btn.style.background = '#e0f2fe'; btn.style.color = '#0369a1'; }, 1200);
    };
  });

  document.getElementById('v-min-btn').onclick = () => { widget.style.display = 'none'; miniPill.style.display = 'block'; };
  miniPill.onclick = () => { miniPill.style.display = 'none'; widget.style.display = 'block'; };
  document.getElementById('v-finish-btn').onclick = () => {
    if (confirm('هل انتهى المختبر من الاختبار وتريد مسح سجل التصفح والبيانات والعودة للشاشة الرئيسية؟')) {
      widget.remove(); miniPill.remove();
      onFinishExam();
    }
  };
}
