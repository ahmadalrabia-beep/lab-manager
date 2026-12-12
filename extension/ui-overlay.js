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

function updateTeacherBroadcastOverlay(imageData, isWhiteboard = false, titleText = '') {
  const id = isWhiteboard ? 'lab-whiteboard-pip' : 'lab-broadcast-overlay';
  let box = document.getElementById(id);
  if (!imageData) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('div'); box.id = id;
    box.style.cssText = isWhiteboard ? 'position:fixed;top:16px;left:16px;width:420px;background:#ffffff;border:3px solid #2563eb;border-radius:14px;z-index:2147483645;box-shadow:0 15px 35px rgba(0,0,0,0.4);overflow:hidden;direction:rtl;' : 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:#020617;z-index:2147483646;display:flex;flex-direction:column;align-items:center;justify-content:center;direction:rtl;';
    box.innerHTML = isWhiteboard ? '<div style="background:#2563eb;color:white;padding:6px 12px;font-size:0.85rem;font-weight:bold;display:flex;justify-content:space-between;"><span>✏️ سبورة المعلم التفاعلية</span><button onclick="this.parentElement.parentElement.remove()" style="background:none;border:none;color:white;cursor:pointer;">✖</button></div><img id="lab-wb-img" style="width:100%;display:block;">' : `<div id="lab-bc-title" style="background:#1e293b;color:#38bdf8;padding:8px 20px;border-radius:999px;margin-bottom:10px;font-weight:bold;">${titleText || '📺 بث مباشر لشاشة المعلم'}</div><img id="lab-broadcast-img" style="max-width:96vw;max-height:88vh;border-radius:12px;border:2px solid #38bdf8;">`;
    document.documentElement.appendChild(box);
  }
  if (!isWhiteboard && titleText) document.getElementById('lab-bc-title').textContent = titleText;
  document.getElementById(isWhiteboard ? 'lab-wb-img' : 'lab-broadcast-img').src = imageData;
}

function showRewardCelebration() {
  const toast = document.createElement('div');
  toast.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#f59e0b,#d97706);color:white;padding:28px 44px;border-radius:24px;z-index:2147483647;text-align:center;font-family:Tahoma,sans-serif;direction:rtl;box-shadow:0 20px 50px rgba(245,158,11,0.6);border:3px solid #fef3c7;';
  toast.innerHTML = '<div style="font-size:4rem;margin-bottom:8px;">⭐🏆⭐</div><h2 style="margin:0 0 6px 0;font-size:1.6rem;">أحسنت! وسام تميز</h2><p style="margin:0;font-size:1.05rem;">منحك المعلم نقطة تميز لإنجازك الرائع!</p>';
  document.documentElement.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

function updateAnnouncementTicker(text) {
  let bar = document.getElementById('lab-news-ticker');
  if (!text) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'lab-news-ticker';
    bar.style.cssText = 'position:fixed;top:0;left:0;width:100vw;background:linear-gradient(90deg,#1e3a8a,#2563eb);color:white;padding:8px 16px;z-index:2147483644;font-family:Tahoma,sans-serif;direction:rtl;display:flex;justify-content:space-between;align-items:center;box-shadow:0 4px 12px rgba(0,0,0,0.3);font-weight:bold;';
    document.documentElement.appendChild(bar);
  }
  bar.innerHTML = `<span>📢 تنبيه المعلم: ${text}</span><button onclick="this.parentElement.remove()" style="background:rgba(255,255,255,0.2);border:none;color:white;border-radius:6px;padding:2px 8px;cursor:pointer;">✖</button>`;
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
  modal.style.cssText = 'position:fixed;top:46px;right:20px;width:340px;background:#1e293b;color:white;border:2px solid #38bdf8;border-radius:16px;padding:20px;z-index:2147483646;font-family:Tahoma,sans-serif;direction:rtl;box-shadow:0 15px 35px rgba(0,0,0,0.6);';
  modal.innerHTML = `<h3 style="margin:0 0 12px 0;color:#38bdf8;font-size:1rem;">📊 سؤال سريع من المعلم:</h3><p style="margin:0 0 14px 0;font-weight:bold;">${question}</p><div style="display:flex;flex-direction:column;gap:8px;">${options.map(o => `<button class="poll-opt-btn" data-val="${o}" style="padding:10px;border:none;border-radius:8px;background:#334155;color:white;font-weight:bold;cursor:pointer;text-align:right;">${o}</button>`).join('')}</div>`;
  document.documentElement.appendChild(modal);
  modal.querySelectorAll('.poll-opt-btn').forEach(b => b.onclick = () => { onAnswer(b.dataset.val); modal.remove(); });
}
