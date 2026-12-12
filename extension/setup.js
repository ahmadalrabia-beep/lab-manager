document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['pcName', 'labName'], (data) => {
    if (data.pcName) document.getElementById('pcName').value = data.pcName;
    if (data.labName) document.getElementById('labName').value = data.labName;
  });

  document.getElementById('saveBtn').addEventListener('click', () => {
    const pcName = document.getElementById('pcName').value.trim();
    const labName = document.getElementById('labName').value;

    if (!pcName) {
      alert('يرجى إدخال اسم أو رقم الجهاز');
      return;
    }

    chrome.storage.local.get(['deviceId'], (existing) => {
      const deviceId = existing.deviceId || (labName + '_' + pcName.replace(/\s+/g, '_') + '_' + Date.now());
      chrome.storage.local.set({ pcName, labName, deviceId }, () => {
        chrome.runtime.sendMessage({ type: 'reconnect' });
        alert('تم حفظ إعدادات الجهاز والاتصال بالمعلم بنجاح!');
        chrome.tabs.getCurrent((tab) => {
          if (tab) chrome.tabs.remove(tab.id);
        });
      });
    });
  });
});
