// Only Test uses this module. Keep assignment records separate from Companion and vocabulary.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const profile = window.SpaceSuite?.profile() || '';
  const historyKey = 'spacesuite:test-history:v1:' + JSON.stringify(profile);
  const format = window.TestTools.time;
  const lastKey='spacesuite:test-active:v1:'+JSON.stringify(profile);
  function remember(id,state) {
    if(!id || state.submitted)return;
    try {localStorage.setItem(lastKey,JSON.stringify({id,attempt:state.attemptId}));} catch {}
  }
  function last() {
    try {return JSON.parse(localStorage.getItem(lastKey));}catch{return null;}
  }
  function forget(state) {
    if(last()?.attempt===state?.attemptId)try {localStorage.removeItem(lastKey);} catch {}
  }
  const date = new Intl.DateTimeFormat('vi-VN', {
    day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  });
  const timestamp = value => date.format(value);
  let current, records = [], visible = 5;
  const sync = window.TestResultSync;
  const onlineProfile = sync?.eligible(profile);
  const observer=onlineProfile && sync.monitor?.(profile);
  function checkpoint(state,data) {
    if(observer && !state.submitted)observer(state,data);
  }
  let sending = false, retry, delay = 5000;
  const pending = () => records.filter(row => row.sync === 'pending' && Array.isArray(row.details));
  function showStatus(panel,id) {
    const line = node('p','');
    line.id='resultSync';
    line.dataset.attempt=id;
    line.setAttribute('role','status');
    panel.append(line);
    status();
  }
  function status() {
    const line=$('resultSync');
    if (line) {
      const r=records.find(row=>row.id===line.dataset.attempt);
      line.textContent = r?.sync==='sent' ? 'Đã đồng bộ kết quả.' :
        r?.sync==='pending' ? 'Đã lưu trên máy · Đang chờ đồng bộ.' : 'Chỉ lưu trên máy.';
    }
    const count = pending().length;
    $('syncSummary').textContent = !onlineProfile ? 'Chế độ khách · Chỉ lưu trên máy.' :
      count ? (sending ? 'Đang đồng bộ ' : 'Chờ kết nối để đồng bộ ') + count + ' lượt làm bài.' :
      records.some(r=>r.sync==='sent') ? 'Đã đồng bộ các lượt nộp mới.' : '';
  }
  async function flush() {
    if (sending || !onlineProfile || !navigator.onLine || !pending().length) return;
    sending = true; clearTimeout(retry); status();
    try {
      while (pending().length) {
        const item = pending().at(-1);
        if (!await sync.send(profile,item)) break;
        if (!loadHistory()) break;
        const saved = records.find(row=>row.id===item.id);
        if (saved) {
          saved.sync='sent';
          localStorage.setItem(historyKey,JSON.stringify(records));
        }
      }
    } catch { /* The next visit or connection retries with the same attempt ID. */ }
    finally {
      sending=false;
      render();
      if (pending().length) {
        retry=setTimeout(flush,delay);
        delay=Math.min(300000,delay*2);
      } else delay=5000;
    }
  }
  window.addEventListener('online',flush);
  window.addEventListener('storage',e=>{ if(e.key===historyKey && loadHistory()) render(); });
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
    status();
    $('historyCount').textContent = records.length + ' lượt';
    const list = $('historyList');
    const expanded=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.attempt));
    list.replaceChildren();
    for (const row of records.slice(0, visible)) {
      const item = document.createElement('li');
      const title = node('div','');
      title.append(node('strong',row.title), node('small',row.kind + ' · ' + timestamp(row.finished)));
      const time = node('div','');
      time.append(node('strong',format(row.elapsed) + ' / ' + format(row.limit)),
        node('small',transitions(row)));
      const grade = node('div','', 'history-grade');
      grade.append(node('strong',row.keyed ? Number(row.grade).toLocaleString('vi-VN') + '/10' : 'Chưa có đáp án'));
      const detail = row.keyed ? row.correct + '/' + row.keyed + ' đúng' : row.filled + '/' + row.total + ' đã làm';
      grade.append(node('small',detail + (row.keyed && row.total > row.keyed ? ' · ' + (row.total-row.keyed) + ' chưa có đáp án' : '')));
      if (row.timeout) title.append(node('small',row.dueAt===row.finished?'Tự nộp khi đến hạn':'Tự nộp khi hết giờ','history-timeout'));
      item.append(title, time, grade);
      if (Array.isArray(row.details)) {
        const review=node('details','','attempt-detail');
        review.dataset.attempt=row.id;
        review.open=expanded.has(row.id);
        const label=row.sync==='sent'?'Đã đồng bộ':row.sync==='pending'?'Đang chờ đồng bộ':'Lưu trên máy';
        review.append(node('summary','Xem từng câu · '+label));
        review.ontoggle=()=>{
          if (!review.open || review.childElementCount>1) return;
          row.details.forEach((answer,i)=>{
            if (!answer) return;
            const outcome=answer.right===null?'Chưa có đáp án':answer.right?'Đúng':'Đáp án: '+answer.expected;
            review.append(node('p',(i+1)+'. '+(answer.answer||'Bỏ trống')+' · '+outcome,answer.right===null?'note':answer.right?'correct':'wrong'));
          });
        };
        item.append(review);
      }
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
  void flush();

  // A single departure can trigger both visibilitychange and pagehide.
  // Do not count blur, dialogs, audio controls or repeated events as extra departures.
  function transition(away) {
    if (!current) return;
    const {state, save, tick} = current;
    if (Date.now() >= endsAt(state)) { tick(); return; }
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

  const endsAt = state => Math.min(state.started + state.limit * 1000, state.dueAt ?? Infinity);
  const displayDue = ms => new Intl.DateTimeFormat('vi-VN', {
    timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }).format(ms)+' (giờ VN)';
  function timing(limit, saved, dueAt=null) {
    const valid = saved && Number.isSafeInteger(saved.started) && saved.started > 0 && saved.started <= Date.now();
    const leaves = valid && Number.isSafeInteger(saved.leaves) && saved.leaves >= 0 ? saved.leaves : 0;
    const away = !!(leaves && saved.away);
    return {
      attemptId:valid && typeof saved.attemptId === 'string' && saved.attemptId ? saved.attemptId :
        window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
      started:valid ? saved.started : Date.now(), limit, dueAt, leaves, returns:leaves - Number(away), away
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
    forget(state);
    if (current?.state.attemptId===state.attemptId) current = null;
    const deadline = endsAt(state);
    const finished = Math.max(state.started,Math.min(Date.now(),deadline));
    const row = {
      ...result, dueAt:state.dueAt, id:state.attemptId, started:state.started, sync:onlineProfile?'pending':'local', finished, timeout:finished === deadline, limit:state.limit,
      elapsed:Math.floor((finished - state.started)/1000), leaves:state.leaves, returns:state.returns
    };
    let stored = false;
    if (loadHistory()) {
      records = [row,...records.filter(r => r.id !== row.id)].sort((a,b) => b.finished-a.finished);
      try { localStorage.setItem(historyKey,JSON.stringify(records)); stored = true; } catch { /* Show the result in memory. */ }
    }
    if(observer && result.details)observer(state,{...result,answers:result.details.map(d=>d.answer)},true);
    render();
    if (stored) void flush();
    else if (onlineProfile) void sync.send(profile,row).catch(()=>{});
    return {finished, elapsed:row.elapsed, stored, message:summary(row) + (stored ? '' : ' · ' + unavailable)};
  }
  async function permit(id,receipt=id) {
    if(!onlineProfile || !sync.slot || submission(id))return;
    const check=await sync.slot(profile,receipt);
    if(check==='locked')throw Error('Bài này đã nộp. Hãy xem kết quả trên thiết bị đã làm bài.');
    if(check!=='ok')throw Error('Cần kết nối mạng để xác nhận lượt nộp trước khi bắt đầu bài mới.');
  }
  function submission(key) {return key?records.find(row=>row.itemKey===key):undefined;}
  function detach(state) {if(current?.state===state)current=null;}
  window.TestRecords = {permit,submission,detach,history:()=>records.slice(),remember,last,forget,checkpoint, endsAt, displayDue, timing, begin, leave, complete, summary, showStatus};
})();
