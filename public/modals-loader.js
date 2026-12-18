document.addEventListener('DOMContentLoaded', () => {
  const container = document.createElement('div');
  container.innerHTML = `
    <div id="settingsModal" class="modal hidden"><div class="modal-content" style="max-width:720px;">
      <div class="modal-header"><h2>⚙️ إعدادات المعمل وأدوات الصيانة</h2><button class="btn danger" onclick="closeSettingsModal()">✖ إغلاق</button></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;text-align:right;">
        <div style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;">
          <h4 style="margin:0 0 10px 0;color:#0284c7;">🔐 أوضاع الدخول والمواقع</h4>
          <button id="visitorModeBtn" class="nav-btn" onclick="toggleVisitorExamMode()">🧑‍💼 الوضع: طلاب المدرسة</button>
          <button id="openAccessBtn" class="nav-btn active-amber" onclick="toggleOpenAccessMode()">🔒 الدخول: مقيد للطلاب</button>
          <button class="nav-btn active-blue" onclick="configureAllowedWebsites()">🌐 حصر التصفح بصفحة محددة</button>
          <button id="whitelistToggleBtn" class="nav-btn" onclick="toggleWhitelistMode()">🛡️ وضع الحصر: لا</button>
        </div>
        <div style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;">
          <h4 style="margin:0 0 10px 0;color:#0284c7;">🎛️ الصوت والعرض والمظهر</h4>
          <button id="muteToggleBtn" class="nav-btn" onclick="toggleGlobalMute()">🔇 الصوت: مكتوم</button>
          <button id="seatingToggleBtn" class="nav-btn" onclick="toggleSeatingView()">🗺️ خريطة الطاولات</button>
          <button id="themeToggleBtn" class="nav-btn" onclick="toggleDarkTheme()">🌓 المظهر الليلي</button>
        </div>
        <div style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;grid-column:span 2;">
          <h4 style="margin:0 0 10px 0;color:#0284c7;">🛠️ الصيانة والأجهزة والذاكرة</h4>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="maintToggleBtn" class="btn neutral" onclick="toggleMaintenanceMode()">🔧 وضع الصيانة: لا</button>
            <button class="btn warning" onclick="closeSettingsModal();openTicketsModal()">🛠️ تذاكر الأعطال</button>
            <button class="btn neutral" onclick="closeSettingsModal();openHealthModal()">🩺 حالة الأجهزة</button>
            <button class="btn teal" onclick="downloadExtensionPackage()">📦 تصدير حزمة الإضافة (ZIP)</button>
            <button class="btn primary" onclick="if(confirm('إعادة تشغيل المتصفح في جميع الأجهزة؟')) sendGlobalCommand({ action: 'restart_browser' })">♻️ إعادة تشغيل المتصفحات</button>
            <button class="btn danger-outline" onclick="deepCleanAll()">🧹 تنظيف عميق للمتصفحات</button>
            <button class="btn danger" onclick="requestClearBioDevices()">🧹 تصفير ذاكرة البصمة</button>
          </div>
        </div>
      </div>
    </div></div>
    <div id="focusModal" class="modal hidden"><div class="modal-content"><div class="modal-header"><h2 id="focusTitle">مراقبة الجهاز</h2><button class="btn danger" onclick="closeFocus()">✖ إغلاق</button></div><img id="focusImage" src=""><div class="modal-actions"><button class="btn warning" onclick="awardStarToFocused()">⭐ وسام تميز</button><button id="showcaseBtn" class="btn purple" onclick="toggleShowcaseStudent()">🌟 عرض شاشته</button><button class="btn primary" onclick="sendWhisperToFocused()">📩 رسالة خاصة</button><button class="btn danger" onclick="sendSingleCommand('lock')">⏸️ قفل</button><button class="btn success" onclick="sendSingleCommand('unlock')">▶️ فتح</button><button class="btn warning" onclick="sendSingleCommand('wipe')">🔄 تصفير</button><button class="btn neutral" onclick="sendSingleCommand('restart_browser')">♻️ إعادة المتصفح</button></div></div></div>
    <div id="wbModal" class="modal hidden"><div class="modal-content" style="max-width:760px;"><div class="modal-header"><h2>✏️ السبورة البيضاء المباشرة</h2><div style="display:flex;gap:8px;"><button class="btn warning" onclick="clearWhiteboard()">🧹 مسح</button><button class="btn danger" onclick="closeWhiteboardModal()">✖ إغلاق</button></div></div><canvas id="wbCanvas" width="700" height="420" style="border:1px solid #cbd5e1;border-radius:12px;cursor:crosshair;width:100%;background:white;"></canvas></div></div>
    <div id="ticketsModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>🛠️ تذاكر أعطال الأجهزة</h2><div style="display:flex;gap:8px;"><button class="btn danger-outline" onclick="clearAllTickets()">🗑️ مسح</button><button class="btn neutral" onclick="closeTicketsModal()">✖ إغلاق</button></div></div><div class="table-container"><table><thead><tr><th>#</th><th>الوقت</th><th>الجهاز</th><th>المُبلّغ</th><th>العطل</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody id="ticketsTableBody"></tbody></table></div></div></div>
    <div id="attReportModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>📋 كشف حضور الحصة - ثانوية دار الحكمة</h2><div style="display:flex;gap:8px;"><button class="btn primary" onclick="window.print()">🖨️ طباعة</button><button class="btn neutral" onclick="closeAttendanceReport()">✖ إغلاق</button></div></div><div id="printableReport"><p id="attReportMeta" style="font-weight:bold;color:#0284c7;"></p><div class="table-container"><table><thead><tr><th>#</th><th>اسم الطالب</th><th>الشعبة</th><th>الجهاز</th><th>وقت الدخول</th><th>الحالة</th></tr></thead><tbody id="attReportBody"></tbody></table></div></div></div></div>
    <div id="studentsModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>👥 قاعدة بيانات طلاب المدرسة (نظام نور + البصمة)</h2><div style="display:flex;gap:8px;"><label for="noorCsvFile" class="btn teal">📥 استيراد كشف نظام نور (CSV)</label><input type="file" id="noorCsvFile" style="display:none;" accept=".csv,.txt" onchange="handleNoorCSVUpload(event)"><button class="btn neutral" onclick="closeStudentsModal()">✖ إغلاق</button></div></div><div class="filter-bar"><input type="text" id="studentSearchInput" placeholder="بحث..." onkeyup="filterStudentsDb()"></div><div class="table-container"><table><thead><tr><th>#</th><th>الاسم</th><th>الشعبة</th><th>السجل المدني</th><th>الحضور</th><th>إجراء</th></tr></thead><tbody id="studentsDbBody"></tbody></table></div></div></div>
    <div id="visitorsModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>🧑‍💼 المختبرون الزوار (الاسم، الهوية، البريد، كلمة المرور)</h2><div style="display:flex;gap:8px;"><label for="csvFile" class="btn teal">📥 استيراد CSV للزوار</label><input type="file" id="csvFile" style="display:none;" accept=".csv" onchange="handleVisitorsCSV(event)"><button class="btn danger" onclick="archiveVisitorsNow()">🗄️ أرشفة وحذف</button><button class="btn neutral" onclick="closeVisitorsModal()">✖ إغلاق</button></div></div><div class="table-container"><table><thead><tr><th>#</th><th>اسم المختبر</th><th>السجل المدني</th><th>البريد الإلكتروني</th><th>كلمة المرور</th></tr></thead><tbody id="visitorsDbBody"></tbody></table></div></div></div>
    <div id="logsModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>📊 سجل الدخول والمواقع</h2><div style="display:flex;gap:8px;"><button class="btn primary" onclick="window.print()">🖨️ طباعة</button><button class="btn danger-outline" onclick="clearAllLogs()">🗑️ مسح</button><button class="btn neutral" onclick="closeLogsModal()">✖ إغلاق</button></div></div><div class="filter-bar"><input type="text" id="logSearchInput" placeholder="بحث..." onkeyup="filterLogsTable()"></div><div class="table-container"><table><thead><tr><th>الوقت</th><th>المعمل</th><th>الجهاز</th><th>الاسم</th><th>الشعبة</th><th>المعلم</th><th>الحدث</th><th>الموقع</th></tr></thead><tbody id="logsTableBody"></tbody></table></div></div></div>
    <div id="healthModal" class="modal hidden"><div class="modal-content logs-modal-box"><div class="modal-header"><h2>🩺 حالة أجهزة المعامل</h2><button class="btn neutral" onclick="closeHealthModal()">✖ إغلاق</button></div><div class="table-container"><table><thead><tr><th>#</th><th>المعمل</th><th>الجهاز</th><th>الحالة</th><th>آخر اتصال</th></tr></thead><tbody id="healthTableBody"></tbody></table></div></div></div>
  `;
  document.body.appendChild(container);
});
function openSettingsModal() { document.getElementById('settingsModal').classList.remove('hidden'); }
function closeSettingsModal() { document.getElementById('settingsModal').classList.add('hidden'); }
