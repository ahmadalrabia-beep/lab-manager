let broadcastStream = null;
let broadcastTimer = null;

async function toggleTeacherBroadcast() {
  const btn = document.getElementById('broadcastBtn');
  if (broadcastStream) {
    clearInterval(broadcastTimer);
    broadcastStream.getTracks().forEach(t => t.stop());
    broadcastStream = null;
    btn.textContent = '📺 بث شاشتي للطلاب';
    btn.className = 'btn primary';
    sendGlobalCommand({ action: 'teacher_broadcast', image: null });
    return;
  }

  try {
    broadcastStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    const video = document.createElement('video');
    video.srcObject = broadcastStream;
    await video.play();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    btn.textContent = '⏹️ إيقاف البث المباشر';
    btn.className = 'btn danger';

    broadcastTimer = setInterval(() => {
      if (!broadcastStream) return;
      canvas.width = 1024;
      canvas.height = Math.round((video.videoHeight / video.videoWidth) * 1024) || 576;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL('image/jpeg', 0.55);
      sendGlobalCommand({ action: 'teacher_broadcast', image: frame });
    }, 500);

    broadcastStream.getVideoTracks()[0].onended = () => { if (broadcastStream) toggleTeacherBroadcast(); };
  } catch (e) {
    alert('تم إلغاء مشاركة الشاشة');
  }
}

function startExamTimer() {
  const mins = prompt('أدخل مدة الاختبار أو النشاط بالدقائق (مثال: 45):', '30');
  if (!mins || isNaN(mins) || Number(mins) <= 0) return;
  sendGlobalCommand({ action: 'start_timer', seconds: Math.round(Number(mins) * 60) });
  alert(`تم تشغيل المؤقت التنازلي لمدة ${mins} دقيقة على شاشات الطلاب!`);
}

function handleShareFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    const labFilter = document.getElementById('labSelect').value;
    const res = await fetch('/api/distribute-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: file.name, fileData: e.target.result, labFilter })
    });
    const data = await res.json();
    if (data.success) alert(`تم إرسال الملف (${data.fileName}) إلى جميع الأجهزة بنجاح!`);
  };
  reader.readAsDataURL(file);
}
