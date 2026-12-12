document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['pcName', 'serverIp'], (data) => {
    if (data.pcName) document.getElementById('pcName').value = data.pcName;
    if (data.serverIp) document.getElementById('serverIp').value = data.serverIp;
  });

  document.getElementById('saveBtn').addEventListener('click', () => {
    const pcName = document.getElementById('pcName').value.trim();
    const serverIp = document.getElementById('serverIp').value.trim();

    if (!pcName || !serverIp) {
      alert('يرجى إدخال اسم الجهاز وعنوان IP المعلم');
      return;
    }

    const deviceId = pcName.replace(/\s+/g, '_') + '_' + Math.floor(Math.random() * 1000);
    chrome.storage.local.set({ pcName, serverIp, deviceId }, () => {
      alert('تم حفظ الإعدادات بنجاح! سيتصل الجهاز الآن بلوحة المعلم.');
      chrome.runtime.sendMessage({ type: 'reconnect' });
      window.close();
    });
  });
});
