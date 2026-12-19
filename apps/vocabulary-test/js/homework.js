import { readPackage, fileLimit, letter, score, renderPaper, assignments, createShelf, applyTiming, soundBlob } from './listening-format.js';

const $ = id => document.getElementById(id);
const audio = $('hwAudio'), sheet = $('hwSheet'), zone = $('assignmentDrop'), message = $('assignmentMessage');
const mapDialog = $('hwMapDialog'), map = $('hwMap'), mapHome = map.parentElement;
const profile = window.SpaceSuite?.profile() || '';
let lesson, key, state, result, current = 0, audioUrl, clipEnd = Infinity, serial = 0;
let clock, entries = [], active = 0;
const tools = window.TestTools;
const records = window.TestRecords;
const reading = () => lesson?.skill === 'reading';
function readingTab(passage) {
  sheet.classList.toggle('show-passage',passage);
  $('showPassage').setAttribute('aria-pressed',String(passage));
  $('showQuestions').setAttribute('aria-pressed',String(!passage));
}
$('showPassage').onclick = () => {readingTab(true);capturePosition();};
$('showQuestions').onclick = () => {readingTab(false);capturePosition();};
const renderMarks = tools.underline(sheet, $('hwMarks'), list => {
  state.marks[current] = list;
  save();
});
const create = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const button = (text, action) => {
  const el = create('button', text);
  el.onclick = action;
  return el;
};
const focusTop = id => {
  $(id).focus({preventScroll:true});
  window.scrollTo(0, 0);
};
const sessionDrafts=new Map();
function draftFor(id){
  if (!id) return null;
  if(sessionDrafts.has(id))return sessionDrafts.get(id);
  try{return JSON.parse(localStorage.getItem(id));} catch{return null;}
}
const expired = data => data?.dueAt!=null && Date.now()>=data.dueAt;
const isItem=()=>key?.startsWith('spacesuite:test-item:');
const fresh = () => ({answers:{}, marks:{}, flags:{}, track:0, active:0, submitted:false,
  ...records.timing(lesson.durationMinutes*60,null,lesson.dueAt), finished:0});
function tick() {
  if (!state || result) return;
  const remaining = Math.min(state.limit,Math.max(0,Math.ceil((records.endsAt(state)-Date.now())/1000)));
  $('listenTime').textContent = tools.time(remaining);
  $('listenTimer').classList.toggle('warning',remaining<=60);
  if (!remaining) finish();
  return remaining;
}
function finish() {
  if (result || !state) return;
  if (mapDialog.open) mapDialog.close();
  if ($('figureViewer').open) $('figureViewer').close();
  $('hwDialog').close();
  gradeAttempt(lesson,state,key);
  renderSession();
}
function gradeAttempt(lesson,state,id) {
  const {grade, correct, filled, rows} = score(lesson,state.answers);
  const record = records.complete(state, {
    title:lesson.title, kind:lesson.skill==='reading'?'Reading':'Listening', total:lesson.total, keyed:lesson.keyed, grade, correct, filled,
    itemKey:id||undefined,receipt:lesson.receipt||id,
    paperId:lesson.id || '', details:lesson.tracks.flatMap((t,part)=>t.questions.map((q,j)=>{
      const row=rows[part][j];
      return {type:q.type || (q.o.length?'choice':'short'), answer:row.response.slice(0,240), right:row.right,
        expected:(row.expected||q.a).slice(0,240)};
    }))
  });
  state.finished = record.finished;
  state.historySaved = record.stored;
  state.submitted = true;
  state.track = state.active = 0;
}
function finalize(data,id,saved) {
  const attempt={...saved,...records.timing(data.durationMinutes*60,saved,data.dueAt)};
  gradeAttempt(data,attempt,id);
  storeDraft(id,attempt);
}
function storeDraft(id,value) {
  try {
    if (!id) return false;
    localStorage.setItem(id,JSON.stringify(value));
    sessionDrafts.delete(id);
    return true;
  } catch {
    sessionDrafts.set(id,structuredClone(value));
    return false;
  }
}
function resume() {
  const draft = fresh();
  try {
    const saved = draftFor(key);
    const prior=records.submission(key);
    if(prior && !saved?.submitted && (!saved?.started || saved.started<=prior.finished)) {
      Object.assign(draft,prior,{attemptId:prior.id,submitted:true,historySaved:true,track:0,active:0});
      delete draft.details;
      entries.forEach(({id},i)=>{draft.answers[id]=prior.details[i]?.answer||'';});
      return draft;
    }
    if (!saved) return draft;
    if (Number.isInteger(saved.track) && lesson.tracks[saved.track]) draft.track = saved.track;
    draft.submitted = saved.submitted === true;
    if(!draft.submitted && saved.position)draft.position=saved.position;
    if (Number.isFinite(saved.started) && saved.started>0 && saved.started<=Date.now()) {
      Object.assign(draft,records.timing(lesson.durationMinutes*60,saved,lesson.dueAt));
      draft.historySaved = saved.historySaved;
      draft.finished = Number.isFinite(saved.finished) ? saved.finished : 0;
    }
    if (Number.isInteger(saved.active) && entries[saved.active]?.part === draft.track) draft.active = saved.active;
    else draft.active = entries.findIndex(e=>e.part===draft.track);
    entries.forEach(({id})=>{ if (saved.flags?.[id]) draft.flags[id]=true; });
    lesson.tracks.forEach((track, i) => {
      if (Array.isArray(saved.marks?.[i])) draft.marks[i] = saved.marks[i].filter(Number.isInteger);
      track.questions.forEach((q, j) => {
        const id = i + '-' + j, value = saved.answers?.[id];
        if (typeof value === 'string' && (!q.o.length || q.o.some((_, n) => letter(n) === value)))
          draft.answers[id] = value;
      });
    });
  } catch { /* The lesson is usable without persistent storage. */ }
  return draft;
}
function capturePosition() {
  if (!state || result || !key || state.submitted)return;
  const previous=state.position?.track===current?state.position:{};
  const text=sheet.querySelector('.paper-text'), questions=sheet.querySelector('.paper-questions');
  state.position={track:current, y:window.scrollY,
    passage:sheet.classList.contains('show-passage'),left:text?.clientHeight?text.scrollTop:previous.left,
    right:questions?.clientHeight?questions.scrollTop:previous.right,
    audio:audio.readyState?audio.currentTime:previous.audio, speed:$('hwSpeed').value};
  storeDraft(key,state);
}
let posTimer;
function schedulePosition(){
  if (!state || result || posTimer)return;
  posTimer=setTimeout(()=>{posTimer=null;capturePosition();},180);
}
function restorePosition(){
  const pos=state.position, session=state;
  if(result || !pos || pos.track!==current)return;
  if(reading())readingTab(!!pos.passage);
  else if(audioUrl){
    const src=audioUrl;
    const seek=()=>{
      if(src!==audioUrl || state!==session || result)return;
      if(Number.isFinite(pos.audio))audio.currentTime=Math.min(pos.audio,audio.duration||pos.audio);
      if([...$('hwSpeed').options].some(o=>o.value===pos.speed)) {
        $('hwSpeed').value=pos.speed;audio.playbackRate=Number(pos.speed);
      }
    };
    if(audio.readyState)seek();
    else audio.addEventListener('loadedmetadata',seek,{once:true});
  }
  const restore=()=>{
    if(state!==session||result||session.track!==pos.track)return;
    const text=sheet.querySelector('.paper-text'),questions=sheet.querySelector('.paper-questions');
    if(text)text.scrollTop=pos.left||0;
    if(questions)questions.scrollTop=pos.right||0;
    window.scrollTo(0,pos.y||0);
    const input=sheet.querySelector('[data-order="'+active+'"] input');
    if(input && input.getClientRects().length)input.focus({preventScroll:true});
  };
  restore();
}
window.addEventListener('scroll',schedulePosition,{passive:true});
sheet.addEventListener('scroll',schedulePosition,{passive:true,capture:true});
window.addEventListener('pagehide',capturePosition);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && state && !result){capturePosition();if(audioUrl)audio.pause();}
});
function save() {
  if (!state.submitted && !result && !expired(lesson)) {
    const {correct,filled,grade}=score(lesson,state.answers);
    state.snapshot={correct,filled,grade};
    records.checkpoint(state,{title:lesson.title,kind:reading()?'Reading':'Listening',paperId:lesson.id||'',
      keyed:lesson.keyed,correct,filled,grade,answers:entries.map(entry=>state.answers[entry.id]||'')});
  }
  if (storeDraft(key,state)) {
    $('hwSaved').textContent = state.submitted ? 'Đã lưu bài làm trên máy' :
      'Đã lưu · Đồng hồ vẫn chạy khi rời bài.';
  } else $('hwSaved').textContent='Chỉ lưu trong phiên này. Hãy tải bài làm trước khi thoát.';
  if(isItem() && !state.submitted)shelf.changed(key,state.away);
}
function report(text) {
  message.className='status';
  message.textContent=text;
}
const shelf=createShelf({win:window,profile,records,launch,finalize,identify,activeKey:()=>key,draft:draftFor,report});
const closeText=$('hwClose').lastChild;
function launch(data,id) {
    document.dispatchEvent(new Event('test:reset'));
    if (expired(data) && !draftFor(id)?.submitted && !records.submission(id)) { shelf.render();return; }
    key=id;
    lesson=data;
    closeText.textContent=isItem()?'Danh sách bài':'Đổi bài';
    $('hwDue').hidden=data.dueAt==null;
    $('hwDue').textContent=data.dueAt==null?'':'Hạn nộp · '+records.displayDue(data.dueAt);
    $('homework').classList.toggle('reading',reading());
    $('homework').classList.toggle('paper',!!lesson.format);
    $('typeGuide').hidden=!lesson.format;
    $('readingTabs').hidden=!reading();
    $('hwSpeed').parentElement.hidden=audio.hidden=reading();
    $('hwTracks').hidden=!!lesson.partNumber;
    $('hwTracks').setAttribute('aria-label',reading()?'Các bài đọc':'Các phần nghe');
    entries = lesson.tracks.flatMap((t,part) => t.questions.map((q,j)=>({part,j,id:part+'-'+j})));
    $('hwPalette').replaceChildren();
    state = resume();
    $('hwTitle').textContent = lesson.partNumber ? 'Bài '+lesson.partNumber+' · '+lesson.tracks[0].title : lesson.title;
    $('hwInfo').textContent = (lesson.partNumber?'':lesson.tracks.length + ' phần · ') + lesson.total + ' câu · ' + lesson.durationMinutes + ' phút · ' +
      (lesson.keyed === lesson.total ? 'Tự chấm' : lesson.keyed ? lesson.keyed+' câu tự chấm' : 'Chưa có đáp án');
    $('hwProgress').max = lesson.total;
    $('hwTracks').replaceChildren(...lesson.tracks.map((t, i) => {
      const item = button('', () => loadTrack(i));
      item.title = t.title;
      item.append(create('span',(reading()?'Passage ':'Part ')+(i+1)),create('small'));
      return item;
    }));
    message.textContent = '';
    $('setup').hidden = true;
    $('homework').hidden = $('listenActions').hidden = false;
    renderSession();
    restorePosition();
    if (isItem()) shelf.render();
}
// Reordering JSON properties, renaming the file or editing a duration does not
// create a second assignment. Preserve pre-existing draft keys during upgrades.
async function identify(data,quiz,original) {
  if(!window.crypto?.subtle)return {identity:original,receipt:original};
  const compact=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim();
  const questions=quiz?quiz.questions.map(q=>compact(q.question)):
    data.tracks.map(t=>t.questions.map(q=>compact(q.q).replace(/\{\{\d+\}\}/g,'{{}}')));
  const signature=JSON.stringify([profile,quiz?'quiz':data.skill||'listening',data?.id||quiz?.testCode||'',questions]);
  const hash=await window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(signature));
  const receipt=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
  const alias='spacesuite:test-alias:v1:'+receipt;
  let identity=original;
  try {
    const known=localStorage.getItem(alias);
    if(known)identity=known;
    else localStorage.setItem(alias,original);
  } catch { /* File bytes still identify the assignment. */ }
  return {identity,receipt};
}
async function open(files) {
  if ($('setup').hidden) return;
  document.dispatchEvent(new Event('test:reset'));
  shelf.cancel();
  const ticket = ++serial;
  const file = files[0];
  message.className = '';
  try {
    if (files.length !== 1 || !/\.(html?|json)$/i.test(file.name))
      throw Error('Chọn một tệp đề HTML hoặc JSON đã đóng gói. Nếu nhận ZIP, hãy giải nén trước.');
    if (!file.size || file.size > fileLimit) throw Error('Tệp trống hoặc vượt quá 96 MB. Hãy kiểm tra lại tệp.');
    message.textContent = 'Đang đọc đề trên thiết bị…';
    const bytes = await file.arrayBuffer();
    if (ticket !== serial || $('setup').hidden) return;
    let quiz;
    const data = readPackage(new TextDecoder().decode(bytes), value => { quiz = value; });
    const digest = window.crypto?.subtle && await window.crypto.subtle.digest('SHA-256', bytes);
    if (ticket !== serial || $('setup').hidden) return;
    const original = digest ? JSON.stringify([profile,[...new Uint8Array(digest)].join('.')]) :
      JSON.stringify([profile,data?.id||quiz?.testCode||'',data?.title||quiz?.testTitle||'',file.size]);
    await shelf.ready;
    const {identity,receipt}=await identify(data,quiz,original);
    if(ticket!==serial)return;
    if (quiz) {
      message.textContent = '';
      const draftKey = identity ? 'spacesuite:test-quiz:v1:' + identity : '';
      if(!draftFor(draftKey)?.started && !expired({dueAt:Date.parse(quiz.deadline)}))await records.permit(draftKey,receipt);
      await shelf.remember(draftKey,{quiz,name:file.name,receipt});
      if(ticket!==serial)return;
      document.dispatchEvent(new CustomEvent('test:quiz-file', {detail:{quiz,name:file.name,draftKey,receipt}}));
      if (!$('setup').hidden) $('btnStart').scrollIntoView({block:'nearest'});
      return;
    }
    data.receipt=receipt;
    const combinedKey=identity ? 'spacesuite:listening:v1:' + identity : '';
    if(data.skill!=='reading')message.textContent='Đang kiểm tra thời lượng audio…';
    const oldDraft=data.mode===undefined && data.dueAt==null && draftFor(combinedKey)?.started &&
      data.tracks.every(t=>t.dueAt==null);
    if ((data.independent && !oldDraft) || data.dueAt!=null) {
      const existing=await shelf.add(data,assignments(data),identity,()=>ticket===serial);
      if(ticket===serial)message.textContent=existing?'Bộ bài đã có. Các bài đã nộp chỉ được xem lại.':'';
      return;
    }
    if(!draftFor(combinedKey)?.started)await records.permit(combinedKey,receipt);
    await applyTiming(window,data,draftFor(combinedKey));
    if(ticket!==serial)return;
    await shelf.remember(combinedKey,data);
    if(ticket===serial)launch(data,combinedKey);
  } catch (error) {
    if (ticket === serial) {
      message.className = 'status';
      message.textContent = error.message;
    }
  }
}

$('assignmentFile').onchange = e => {
  if (e.target.files.length) open([...e.target.files]);
  e.target.value = '';
};

document.addEventListener('dragover', e => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault();
  if (!$('setup').hidden) zone.classList.add('dragging');
});
document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) zone.classList.remove('dragging');
});
document.addEventListener('drop', e => {
  zone.classList.remove('dragging');
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault();
  open([...e.dataTransfer.files]);
});
function releaseSound() {
  clipEnd = Infinity;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  if (audioUrl) URL.revokeObjectURL(audioUrl);
  audioUrl = null;
}
$('hwClose').onclick = () => {
  const fromList=isItem();
  capturePosition();
  records.forget(state);
  if (!result) records.leave();
  save();
  releaseSound();
  clearInterval(clock);
  $('homework').hidden = $('listenActions').hidden = true;
  $('setup').hidden = false;
  lesson = state = result = key = null;
  sheet.replaceChildren();
  $('hwTracks').replaceChildren();
  $('hwClips').replaceChildren();
  $('hwTitle').textContent = $('hwTrack').textContent = $('hwScore').textContent = '';
  $('hwNext').onclick = null;
  entries = [];
  $('hwPalette').replaceChildren();
  $('assignmentMessage').textContent = '';
  if (sheet.classList.contains('pen')) $('hwPen').click();
  renderMarks();
  if (fromList) { shelf.render();focusTop('assignmentShelf'); }
  else focusTop('assignmentFile');
};
function refreshMap() {
  tools.palette($('hwPalette'),entries.map(({id,part,j},i)=>({
    answer: state.answers[id]?.trim(), flag: state.flags[id], current:i===active
  })),jump);
  if (result) entries.forEach(({part,j},i)=>{
    $('hwPalette').children[i].classList.toggle('wrong',result.rows[part][j].right===false);
  });
}
function setActive(i) {
  active = state.active = i;
  for (const el of sheet.querySelectorAll('.hw-question')) el.classList.toggle('active',Number(el.dataset.order)===i);
  refreshMap();
}
// Keep one set of numbered buttons for the desktop sidebar and mobile sheet.
$('hwOpenMap').onclick = () => {
  mapDialog.append(map);
  mapDialog.showModal();
  $('hwPalette').querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
};
$('hwCloseMap').onclick = () => mapDialog.close();
mapDialog.onclose = () => mapHome.append(map);
window.matchMedia?.('(max-width:760px)').addEventListener('change', e => {
  if (!e.matches && mapDialog.open) mapDialog.close();
});
function jump(i) {
  if (mapDialog.open) mapDialog.close();
  const {part} = entries[i];
  if (part!==current) loadTrack(part,false);
  setActive(i);
  if (reading()) readingTab(false);
  const target=sheet.querySelector('[data-order="'+i+'"]');
  const player=$('hwTrack').closest('.hw-player');
  const offset = document.querySelector('.top').offsetHeight + (getComputedStyle(player).position==='sticky' ? player.offsetHeight : 0) + 22;
  sheet.style.setProperty('--question-offset',offset+'px');
  target.scrollIntoView({block:reading()?'nearest':'start'});
  (target.querySelector('input') || target).focus({preventScroll:true});
  save();
}
function progress() {
  let count = 0;
  lesson.tracks.forEach((t, i) => {
    const n = t.questions.filter((_, j) => state.answers[i+'-'+j]?.trim()).length;
    $('hwTracks').children[i].lastChild.textContent = n + '/' + t.questions.length;
    count += n;
  });
  $('hwProgress').value = count;
  $('hwMapCount').textContent = $('hwCount').textContent = count + '/' + lesson.total;
  $('hwOpenMap').setAttribute('aria-label','Mở phiếu trả lời, đã làm '+count+' trên '+lesson.total+' câu');
  refreshMap();
  return count;
}
function submissionSummary() {
  if (!state.finished) return '';
  return records.summary({...state,elapsed:Math.max(0,Math.floor((state.finished-state.started)/1000))});
}
function renderSession() {
  clearInterval(clock);
  $('listenTimer').hidden = state.submitted;
  $('listenTimer').setAttribute('aria-label','Thời gian còn lại');
  result = state.submitted ? score(lesson, state.answers) : null;
  $('hwSubmit').hidden = !!result;
  $('hwDownload').hidden = !result;
  $('hwDownload').textContent=isItem()?'Tải cả bộ':'Tải bài làm';
  const panel = $('hwScore');
  panel.hidden = !result;
  panel.replaceChildren();
  if (result) {
    panel.append(create('h2', result.grade === null ? 'Đã hoàn thành bài làm' : 'Kết quả · ' + result.grade + '/10'));
    const lines = ['Đã nộp · Chỉ xem lại.'];
    const used = Math.max(0,Math.floor((state.finished-state.started)/1000));
    if (state.finished && state.finished===state.dueAt) lines.push('Đến hạn nộp. Bài đã tự nộp.');
    else if (state.finished && used >= state.limit) lines.push('Hết giờ. Bài đã tự nộp.');
    if (lesson.keyed) lines.push('Đúng ' + result.correct + '/' + lesson.keyed + ' câu có đáp án.');
    if (lesson.total > lesson.keyed) lines.push((lesson.total-lesson.keyed)+' câu chưa có đáp án.');
    if (result.filled < lesson.total) lines.push('Bỏ trống '+(lesson.total-result.filled)+' câu.');
    panel.append(create('p',lines.join(' ')), create('p',submissionSummary()));
    if (state.historySaved && records.showStatus) records.showStatus(panel,state.attemptId);
    if (state.historySaved === false) panel.append(create('p','Không lưu được lịch sử. Hãy tải bài làm trước khi thoát.'));
  }
  loadTrack(state.track, false);
  if (!result) {
    records.remember(key,state);
    clock = setInterval(tick, 500);
    records.begin(state,save,tick);
    tick();
  }
  focusTop(result ? 'hwScore' : 'hwTitle');
  if (result) {
    panel.scrollIntoView({block:'nearest'});
    if(isItem())shelf.render();
  }
}
function loadTrack(i, scroll = true) {
  releaseSound();
  if(state.track!==i)state.position=null;
  current = state.track = i;
  active = state.active = !scroll && entries[state.active]?.part===i ? state.active : entries.findIndex(e=>e.part===i);
  const t = lesson.tracks[i];
  [...$('hwTracks').children].forEach((b,n) => b.setAttribute('aria-pressed',String(i===n)));
  $('hwTrack').textContent = reading() || lesson.partNumber ? t.title : /^Part\s+\d+/i.test(t.title) ? t.title : 'Part '+(i+1)+' · '+t.title;
  const tab = $('hwTracks').children[i];
  $('hwTracks').scrollLeft = tab.offsetLeft-$('hwTracks').children[0].offsetLeft;
  $('hwPrevious').hidden = i === 0;
  const last = i === lesson.tracks.length - 1;
  $('hwNext').textContent = !last ? 'Phần sau →' : result ? (isItem()?'Tải kết quả cả bộ':'Tải bài làm') : 'Nộp bài';
  $('hwNext').onclick = !last ? () => loadTrack(i+1) : result ? download : confirmAction;
  $('hwAudioError').textContent = '';
  if (!reading()) loadAudio(t);
  else { $('hwClips').replaceChildren(); readingTab(true); }
  renderSheet(t);
  setActive(active);
  progress();
  save();
  if (scroll) {
    (reading() ? tab : $('hwTrack')).focus({preventScroll:true});
    if (!$('hwTracks').hidden) $('hwTracks').scrollIntoView({block:'start'});
  }
}
function loadAudio(t) {
  audioUrl = URL.createObjectURL(soundBlob(window,t));
  audio.src = audioUrl;
  audio.defaultPlaybackRate = audio.playbackRate = Number($('hwSpeed').value);
  const clips = $('hwClips');
  clips.replaceChildren();
  if (t.parts.length) {
    clips.append(button('Nghe cả bài', () => play(0,Infinity)));
    const firstNumber = entries.findIndex(entry => entry.part === current) + 1;
    t.parts.forEach(([start,end],j) => clips.append(button('Câu '+(firstNumber+j), () => play(start,end))));
  }
}
function play(start, end) {
  clipEnd = end;
  audio.currentTime = start;
  audio.play().catch(error => { if (error.name !== 'AbortError') $('hwAudioError').textContent = 'Không phát được đoạn nghe. Hãy thử lại bằng nút phát.'; });
}
audio.ontimeupdate = () => {
  if(audioUrl)schedulePosition();
  if (audio.currentTime >= clipEnd) { audio.pause(); clipEnd = Infinity; }
};
audio.onerror = () => {
  if (audioUrl) $('hwAudioError').textContent = 'Không phát được audio. Hãy thử trình duyệt khác hoặc nhờ giáo viên xuất lại bằng MP3.';
};
$('hwSpeed').onchange = e => { audio.playbackRate = Number(e.target.value); };
$('hwPrevious').onclick = () => loadTrack(current - 1);

function withWords(el,text) {
  el.textContent = text;
  el.setAttribute('data-markable','');
  return el;
}
function renderSheet(t) {
  sheet.replaceChildren();
  if (lesson.format) {
    renderPaper({sheet, track:t, reading:reading(), part:current, state, result,
      offset:entries.findIndex(e=>e.part===current), jump,tick,
      activate(i){ if (active!==i) { setActive(i); save(); } },
      update(){ progress(); save(); }
    });
    renderMarks(state.marks[current]);
    return;
  }
  if (t.intro) sheet.append(withWords(create('p','','hw-intro'),t.intro));
  t.questions.forEach((q,j) => {
    const id = current+'-'+j;
    const group = create('section','','hw-question panel');
    const order = entries.findIndex(e=>e.id===id);
    group.tabIndex = -1;
    group.dataset.order = order;
    group.classList.toggle('short', !q.o.length);
    const activate = () => { if (active!==order) { setActive(order); save(); } };
    group.addEventListener('focusin', activate);
    group.addEventListener('pointerdown', activate);
    const title = create('h3');
    title.append(create('span', String(order+1), 'hw-num'), withWords(create('span'),q.q));
    if (!result) {
      const flag=button('',()=>{
        state.flags[id]=!state.flags[id];
        flag.setAttribute('aria-pressed',String(state.flags[id]));
        refreshMap(); save();
      });
      flag.className='hw-flag';
      flag.setAttribute('aria-label','Đánh dấu câu '+(order+1));
      flag.setAttribute('aria-pressed',String(!!state.flags[id]));
      const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
      icon.setAttribute('class','icon');
      const use=document.createElementNS(icon.namespaceURI,'use');
      use.setAttribute('href','#flag'); icon.append(use); flag.append(icon);
      title.append(flag);
    }
    group.append(title);
    const grade = result?.rows[current][j];
    if (q.o.length) {
      q.o.forEach((option,n) => {
        const value = letter(n);
        const choice = button('', () => {
          if (result || !tick()) return;
          state.answers[id] = state.answers[id] === value ? '' : value;
          for (const b of group.querySelectorAll('.hw-option')) b.setAttribute('aria-pressed', String(b.value === state.answers[id]));
          progress(); save();
        });
        choice.className = 'option hw-option';
        choice.value = value;
        choice.disabled = !!result;
        choice.setAttribute('aria-pressed',String(value === state.answers[id]));
        choice.append(create('span', value,'key'),withWords(create('span'),option));
        if (result && value === q.a) choice.classList.add('hw-right');
        group.append(choice);
      });
    } else {
      const input = create('input');
      input.type = 'text'; input.autocomplete = 'off'; input.spellcheck = false;
      input.placeholder = 'Nhập câu trả lời';
      input.setAttribute('aria-label','Câu '+(order+1));
      input.value = state.answers[id] || '';
      input.readOnly = !!result;
      input.oninput = () => { if (result || !tick()) return; state.answers[id] = input.value; progress(); save(); };
      group.append(input);
    }
    if (grade) {
      const label = grade.right === null ? 'Chưa có đáp án' : grade.right ? 'Đúng' : grade.response ? 'Sai' : 'Bỏ trống';
      group.append(create('p', label + (q.a ? ' · Đáp án đúng là ' + q.a : ''), grade.right === null ? 'note' : grade.right ? 'correct' : 'wrong'));
    }
    sheet.append(group);
  });
  if (t.tip) sheet.append(create('p', (t.tipTitle ? t.tipTitle+' · ' : '') + t.tip, 'hw-intro'));
  renderMarks(state.marks[current]);
}
document.addEventListener('visibilitychange', tick);
window.addEventListener('pageshow', tick);
window.addEventListener('storage',event=>{
  if(!key || event.key!==key || !state || result || !draftFor(key)?.submitted)return;
  records.detach(state);
  state=resume();
  renderSession();
});
function confirmAction() {
  if(result||!state||!tick())return;
  audio.pause();
  $('hwConfirmTitle').textContent='Nộp bài?';
  const empty = lesson.total - progress();
  $('hwWarning').textContent = (empty?'Bạn còn '+empty+' câu bỏ trống. ':'Bạn đã trả lời đủ các câu. ')+
    (lesson.keyed?'Sau khi nộp, bạn chỉ có thể xem lại bài và đáp án.':'Đã nộp sẽ không thể làm lại.');
  $('hwConfirm').textContent='Nộp bài';
  $('hwDialog').showModal();
}
$('hwSubmit').onclick=confirmAction;
$('hwCancel').onclick=()=>$('hwDialog').close();
$('hwConfirm').onclick=()=>{
  $('hwDialog').close();
  if(!result && state)finish();
};
function download() {
  if (!result) return;
  if (isItem() && shelf.download(key))return;
  const lines = [lesson.title, profile || 'Khách', submissionSummary(), 'Đã làm '+result.filled+'/'+lesson.total+' câu'];
  if (lesson.keyed) lines.push('Đúng '+result.correct+'/'+lesson.keyed+' câu có đáp án · '+result.grade+'/10');
  let number=0;
  lesson.tracks.forEach((t,i) => {
    lines.push('',(i+1)+'. '+t.title);
    t.questions.forEach((q,j) => {
      const {right,response,expected} = result.rows[i][j];
      lines.push((++number)+'. '+q.q, '  '+(response || 'Bỏ trống')+' · '+(right === null ? 'Chưa có đáp án' : right ? 'Đúng' : 'Đáp án đúng là '+(expected||q.a)));
    });
  });
  const link = create('a');
  link.download = ('Bài làm - '+lesson.title).replace(/[\\/:*?"<>|]/g,' ').slice(0,120)+'.txt';
  link.href = URL.createObjectURL(new Blob(['\ufeff'+lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
}
$('hwDownload').onclick = download;
if ('scrollRestoration' in window.history)window.history.scrollRestoration='manual';
void shelf.resume(records.last()?.id);
$('assignmentFile').disabled = false;
window.SpaceSuite?.ready();
