document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['pcName'], (data) => {
    if (data.pcName) document.getElementById('pcName').value = data.pcName;
  });

  document.getElementById('saveBtn').addEventListener('click', () => {
    const pcName = document.getElementById('pcName').value.trim();

    if (!pcName) {
      alert('يرجى إدخال اسم أو رقم الجهاز');
      return;
    }

    chrome.storage.local.get(['deviceId'], (existing) => {
      const deviceId = existing.deviceId || (pcName.replace(/\s+/g, '_') + '_' + Date.now());
      chrome.storage.local.set({ pcName, deviceId }, () => {
        chrome.runtime.sendMessage({ type: 'reconnect' });
        alert('تم حفظ اسم الجهاز والاتصال التلقائي بالمعلم بنجاح!');
        chrome.tabs.getCurrent((tab) => {
          if (tab) chrome.tabs.remove(tab.id);
        });
      });
    });
  });
});
