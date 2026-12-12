const WebSocket = require('ws');
const store = require('./storage-manager');
const seating = require('./seating-store');
const tickets = require('./tickets-store');

function setupWebSocket(wss, students, getConfig, setTeacher, getTeacher, pushRoster) {
  let pollResults = {}, showcaseId = null;

  function broadcastList() {
    const t = getTeacher();
    if (!t || t.readyState !== WebSocket.OPEN) return;
    const list = Array.from(students.entries()).map(([id, s]) => ({
      id, pcName: s.pcName, labName: s.labName, studentName: s.studentName,
      studentClass: s.studentClass, handRaised: !!s.handRaised, hasIssue: !!s.hasIssue,
      stars: s.stars || 0, loginTime: s.loginTime || '-'
    }));
    t.send(JSON.stringify({ type: 'student_list', list }));
  }

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      try {
        const d = JSON.parse(raw), cfg = getConfig(), t = getTeacher();
        if (d.type === 'register_teacher') { setTeacher(ws); broadcastList(); }
        else if (d.type === 'register_student') {
          students.set(d.id, { ws, pcName: d.pcName, labName: d.labName || 'المعمل الأول', studentName: d.studentName || 'بانتظار التسجيل', studentClass: d.studentClass || '', civilId: d.civilId || '', handRaised: false, hasIssue: false, stars: 0, loginTime: '-' });
          seating.updateDeviceHealth(d.pcName, d.labName || 'المعمل الأول', 'متصل');
          ws.send(JSON.stringify({ type: 'teacher_info_update', ...cfg }));
          ws.send(JSON.stringify({ type: 'update_roster', roster: store.getSafeRoster() }));
          broadcastList();
        } else if (d.type === 'student_checkin' && students.has(d.id)) {
          const st = students.get(d.id), now = d.studentName !== 'بانتظار التسجيل' ? new Date().toLocaleTimeString('ar-SA') : '-';
          Object.assign(st, { studentName: d.studentName, studentClass: d.studentClass || '', civilId: d.civilId || '', loginTime: now });
          broadcastList();
          if (d.studentName !== 'بانتظار التسجيل') store.appendLog({ event: '✅ دخول مؤكد', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: cfg.teacherName, url: '-' });
        } else if (d.type === 'report_issue' && students.has(d.id)) {
          const st = students.get(d.id); st.hasIssue = true; tickets.addTicket(st.labName, st.pcName, st.studentName, d.issue); broadcastList();
          if (t?.readyState === WebSocket.OPEN) t.send(JSON.stringify({ type: 'issue_alert', pcName: st.pcName, labName: st.labName, studentName: st.studentName, issue: d.issue }));
        } else if (d.type === 'raise_hand' && students.has(d.id)) {
          const st = students.get(d.id); st.handRaised = d.raised; broadcastList();
          if (d.raised && t?.readyState === WebSocket.OPEN) t.send(JSON.stringify({ type: 'hand_alert', pcName: st.pcName, labName: st.labName, studentName: st.studentName }));
        } else if (d.type === 'poll_answer') {
          pollResults[d.answer] = (pollResults[d.answer] || 0) + 1;
          if (t?.readyState === WebSocket.OPEN) t.send(JSON.stringify({ type: 'poll_update', results: pollResults }));
        } else if (d.type === 'url_visited' && students.has(d.id)) {
          const st = students.get(d.id); store.appendLog({ event: 'زيارة موقع', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: cfg.teacherName, url: d.url });
        } else if (d.type === 'screen_update') {
          if (t?.readyState === WebSocket.OPEN) t.send(JSON.stringify({ type: 'student_screen', id: d.id, image: d.image }));
          if (showcaseId === d.id) students.forEach((s, sid) => sid !== d.id && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ action: 'teacher_broadcast', image: d.image, title: `🌟 نموذج متميز: ${students.get(d.id)?.studentName}` })));
        } else if (d.type === 'violation_alert' && students.has(d.id)) {
          const st = students.get(d.id); store.appendLog({ event: '⚠️ موقع محظور', labName: st.labName, pcName: st.pcName, studentName: st.studentName, studentClass: st.studentClass, teacherName: cfg.teacherName, url: d.url });
          if (t?.readyState === WebSocket.OPEN) t.send(JSON.stringify({ type: 'violation_alert', pcName: st.pcName, labName: st.labName, studentName: `${st.studentName} (${st.studentClass})`, url: d.url }));
        } else if (d.type === 'upload_visitors') { store.saveVisitors(d.visitors); pushRoster(); }
        else if (d.type === 'teacher_command') {
          if (d.command.action === 'start_poll') pollResults = {};
          if (d.command.action === 'showcase_student') { showcaseId = d.target; if (!d.target) students.forEach(s => s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify({ action: 'teacher_broadcast', image: null }))); return; }
          if (d.command.action === 'award_star' && students.has(d.target)) { const st = students.get(d.target); st.stars = (st.stars || 0) + 1; broadcastList(); }
          if (d.target === 'all') students.forEach(s => (!d.labFilter || d.labFilter === 'الكل' || s.labName === d.labFilter) && s.ws.readyState === WebSocket.OPEN && s.ws.send(JSON.stringify(d.command)));
          else if (students.has(d.target)) students.get(d.target).ws.send(JSON.stringify(d.command));
        }
      } catch (e) {}
    });
    ws.on('close', () => {
      if (ws === getTeacher()) setTeacher(null);
      else {
        for (const [id, s] of students.entries()) if (s.ws === ws) {
          seating.updateDeviceHealth(s.pcName, s.labName, 'غير متصل');
          if (s.studentName !== 'بانتظار التسجيل' && getTeacher()?.readyState === WebSocket.OPEN) getTeacher().send(JSON.stringify({ type: 'device_disconnected', pcName: s.pcName, labName: s.labName, studentName: s.studentName }));
          students.delete(id); break;
        }
        broadcastList();
      }
    });
  });
}
module.exports = { setupWebSocket };
