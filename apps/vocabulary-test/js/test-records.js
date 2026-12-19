// Only Test uses this module. Keep assignment records separate from Companion and vocabulary.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const profile = window.SpaceSuite?.profile() || '';
  const historyKey = 'spacesuite:test-history:v1:' + JSON.stringify(profile);
  const format = window.TestTools.time;
  const date = new Intl.DateTimeFormat('vi-VN', {
    day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  });
  const timestamp = value => date.format(value);
  let current, records = [], visible = 5;
  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(historyKey));
      records = Array.isArray(saved) ? saved.filter(r => r && typeof r.title === 'string' &&
        Number.isFinite(r.finished) && r.finished > 0 && r.finished < 8640000000000000 &&
        Number.isInteger(r.elapsed) && r.elapsed >= 0 && Number.isInteger(r.total) && r.total > 0) : [];
      return true;
    } catch { return false; }
  }
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function transitions(row) {
    return 'Rời bài ' + row.leaves + ' lần · Quay lại ' + row.returns + ' lần';
  }
  function summary(row) {
    return 'Nộp lúc ' + timestamp(row.finished) + ' · Đã làm ' + format(row.elapsed) + ' · ' + transitions(row);
  }
  function render() {
    $('historyCount').textContent = records.length + ' lượt';
    const list = $('historyList');
    list.replaceChildren();
    for (const row of records.slice(0, visible)) {
      const item = document.createElement('li');
      const title = node('div','');
      title.append(node('strong',row.title), node('small',row.kind + ' · ' + timestamp(row.finished)));
      const time = node('div','');
      time.append(node('strong',format(row.elapsed) + ' / ' + format(row.limit)),
        node('small',transitions(row)));
      const grade = node('div','', 'history-grade');
      grade.append(node('strong',row.keyed ? Number(row.grade).toLocaleString('vi-VN') + '/10' : 'Chờ giáo viên'));
      const detail = row.keyed ? row.correct + '/' + row.keyed + ' đúng' : row.filled + '/' + row.total + ' đã làm';
      grade.append(node('small',detail + (row.keyed && row.total > row.keyed ? ' · ' + (row.total-row.keyed) + ' chờ chấm' : '')));
      if (row.timeout) title.append(node('small','Tự nộp khi hết giờ','history-timeout'));
      item.append(title, time, grade);
      list.append(item);
    }
    $('historyEmpty').hidden = !!records.length;
    $('historyMore').hidden = records.length <= visible;
  }
  $('historyMore').onclick = () => { visible += 5; render(); };
  $('historyOwner').textContent = profile || 'Khách';
  const unavailable = 'Trình duyệt không lưu được lịch sử. Hãy lưu kết quả trước khi thoát.';
  if (!loadHistory()) $('historyEmpty').textContent = unavailable;
  render();

  // A single departure can trigger both visibilitychange and pagehide.
  // Do not count blur, dialogs, audio controls or repeated events as extra departures.
  function transition(away) {
    if (!current) return;
    const {state, save, tick} = current;
    if (Date.now() >= state.started + state.limit * 1000) { tick(); return; }
    if (state.away === away) return;
    state.away = away;
    if (away) state.leaves++;
    else state.returns++;
    save();
  }
  const visibility = () => transition(document.visibilityState === 'hidden');
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',() => transition(true));
  window.addEventListener('pageshow',visibility);

  function timing(limit, saved) {
    const valid = saved && Number.isSafeInteger(saved.started) && saved.started > 0 && saved.started <= Date.now();
    const leaves = valid && Number.isSafeInteger(saved.leaves) && saved.leaves >= 0 ? saved.leaves : 0;
    const away = !!(leaves && saved.away);
    return {
      attemptId:valid && typeof saved.attemptId === 'string' && saved.attemptId ? saved.attemptId :
        window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      started:valid ? saved.started : Date.now(), limit, leaves, returns:leaves - Number(away), away
    };
  }
  function begin(state, save, tick) {
    current = {state, save, tick};
    visibility();
  }
  function leave() {
    transition(true);
    current = null;
  }
  function complete(state, result) {
    current = null;
    const deadline = state.started + state.limit * 1000;
    const finished = Math.max(state.started,Math.min(Date.now(),deadline));
    const row = {
      ...result, id:state.attemptId, finished, timeout:finished === deadline, limit:state.limit,
      elapsed:Math.floor((finished - state.started)/1000), leaves:state.leaves, returns:state.returns
    };
    let stored = false;
    if (loadHistory()) {
      records = [row,...records.filter(r => r.id !== row.id)].sort((a,b) => b.finished-a.finished);
      try { localStorage.setItem(historyKey,JSON.stringify(records)); stored = true; } catch { /* Show the result in memory. */ }
    }
    render();
    return {finished, elapsed:row.elapsed, stored, message:summary(row) + (stored ? '' : ' · ' + unavailable)};
  }
  window.TestRecords = {timing, begin, leave, complete, summary};
})();
