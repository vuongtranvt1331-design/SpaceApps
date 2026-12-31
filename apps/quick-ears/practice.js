const $ = selector => document.querySelector(selector);
const topic = $('#topic'), lesson = $('#lesson'), player = $('audio'), input = $('#answer'), result = $('#result');
const panel = $('#panel');
const main = $('main'), check = $('form [type=submit]'), skip = $('#skip'), next = $('#next');
const {t, language} = window.DictationUI;
const names = {'ielts-listening':'IELTS Listening','english-conversations':'English Conversations','short-stories':'Short Stories','toefl-listening':'TOEFL Listening',numbers:'Numbers','spelling-names':'Spelling Names'};
const localPreview = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let packedLessons = new Set();
let catalog = [], parts = [], records = [], index = 0, ticket = 0, scene = 'menu';
const historyStore = window.QuickEarsHistory;
const emptyCarry = () => ({first:0,replayed:0,skipped:0});
let carry = emptyCarry(), signature = '', pendingSave, latest = new Map();
function lessonSignature(rows) {
  let hash = 2166136261;
  for (const row of rows) for (const ch of row.answer+'\n'+row.audio+'\n') hash=Math.imul(hash^ch.codePointAt(0),16777619);
  return hash>>>0;
}
function saveProgress(final = false) {
  clearTimeout(pendingSave);
  if (!parts.length || !['exercise','summary'].includes(scene)) return;
  const checkpoint = final ? null : {signature, stage:scene, index, carry,
    draft:scene==='exercise' ? input.value : '',
    records:records.slice(0,index+1).map(r=>[r.attempts,
      Number(r.correct)+2*Number(r.first)+4*Number(r.skipped)+8*Number(r.heard)+16*Number(r.repeated)+32*Number(r.ended)])};
  if (!historyStore.tracker.save(records,checkpoint,carry)) $('#status').textContent=t('Could not save progress. Check storage or reopen the latest saved run.');
}
function flushProgress() {
  if(scene==='exercise' || (scene==='summary' && index<parts.length)) saveProgress();
}
window.addEventListener('pagehide',flushProgress);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushProgress();});
function selectLesson(item) {
  topic.value=item.topic;populate();
  if(item.topic==='ielts-listening'){
    const [book,test]=groupOf(item);$('#book').value=book;populate(1);$('#test').value=test;populate(2);
  }
  lesson.value=item.slug;updatePickerActions();
}
function updatePickerActions(){
  $('#start').disabled = !lesson.value;
  $('#continue-lesson').disabled = !historyStore.resumable(latest.get(lesson.value));
}
lesson.onchange=()=>{
  ticket++; $('#retry').hidden=true; $('#status').textContent=''; updatePickerActions();
};
function restoreProgress(run) {
  if(!historyStore.resumable(run)||run.total!==parts.length)return false;
  const c=run.checkpoint;
  if(!c){
    carry={first:run.first,replayed:run.replayed,skipped:run.skipped};
    index=carry.first+carry.replayed+carry.skipped;
    historyStore.tracker.restore(run);historyStore.tracker.currentRun.grading='mixed';
    show('exercise');showPart();saveProgress();return true;
  }
  if(c.signature!==signature || !Number.isInteger(c.index)||c.index<0||c.index>=parts.length||
    !['exercise','summary'].includes(c.stage)||typeof c.draft!=='string'||!c.carry||
    !['first','replayed','skipped'].every(k=>Number.isSafeInteger(c.carry[k])&&c.carry[k]>=0)||
    !Array.isArray(c.records)||c.records.length!==c.index+1||
    !c.records.every(r=>Array.isArray(r)&&Number.isSafeInteger(r[0])&&r[0]>=0&&Number.isInteger(r[1])&&r[1]>=0&&r[1]<64))return false;
  historyStore.tracker.restore(run);index=c.index;carry=c.carry;
  c.records.forEach(([attempts,flags],i)=>{
    const r=records[i];r.attempts=attempts;
    ['correct','first','skipped','heard','repeated','ended'].forEach((name,bit)=>{r[name]=Boolean(flags&(1<<bit));});
  });
  if(c.stage==='summary'){renderSummary(false);return true;}
  show('exercise');showPart(c.draft);
  return true;
}

let volume = 100;
let fullAnswer = false;
const ratePicker = $('#playback-rate');
let playbackRate = 1;
try {
  const saved = JSON.parse(localStorage.getItem('quick_ears_settings'));
  if (Number.isFinite(saved?.volume)) volume = Math.max(0, Math.min(100, saved.volume));
  fullAnswer = saved?.fullAnswer === true;
  if (Array.from(ratePicker.options).some(option => Number(option.value) === saved?.playbackRate)) {
    playbackRate = saved.playbackRate;
  }
} catch {}
function saveSettings() {
  try { localStorage.setItem('quick_ears_settings', JSON.stringify({volume, fullAnswer, playbackRate})); } catch {}
}
function applySpeed() {
  // The default survives a source change. The current rate takes effect without seeking.
  player.defaultPlaybackRate = playbackRate;
  player.playbackRate = playbackRate;
  player.preservesPitch = true;
}
ratePicker.value = String(playbackRate);
applySpeed();
ratePicker.onchange = () => {
  playbackRate = Number(ratePicker.value);
  applySpeed();
  saveSettings();
};
function applySettings() {
  $('#full-answer').checked = fullAnswer;
  $('#volume').value = volume;
  player.volume = $('#volume').valueAsNumber / 100;
  player.muted = volume === 0;
  $('.volume-row [data-common-game-icon]').dataset.commonGameIcon = volume === 0 ? 'sound-off' : 'sound-on';
  const level = $('#volume').value + '%';
  $('#volume').setAttribute('aria-valuetext', level);
  $('#volume').style.setProperty('--level', level);
}
$('#preferences').oninput = () => {
  volume = $('#volume').valueAsNumber;
  fullAnswer = $('#full-answer').checked;
  applySettings();
  saveSettings();
};
applySettings();
function show(sceneName) {
  scene = sceneName;
  for (const id of ['menu','picker','exercise','summary','history']) ($('#'+id) && ($('#'+id).hidden = scene !== id));
  $('#pause').hidden = scene !== 'exercise'; $('main').dataset.scene = scene;
}
let resumeAudio = false;
function openPanel() {
  const inLesson = scene === 'exercise';
  $('#back-menu').hidden = !inLesson;
  $('#resume').textContent = t(inLesson ? 'Continue' : 'Done');
  $('#resume').dataset.commonGameIcon = inLesson ? 'play' : 'check';
  resumeAudio = inLesson && !player.paused && !player.ended;
  stopAudio();
  if (!panel.open) panel.showModal();
}
$('#menu-settings').onclick = $('#pause').onclick = openPanel;
$('#resume').onclick = () => panel.close();
panel.addEventListener('close', () => {
  if (scene !== 'exercise' || panel.open) return;
  if (resumeAudio) playAudio();
  resumeAudio = false;
  focusAnswer();
});
function menu() {
  flushProgress(); ticket++; resumeAudio = false; stopAudio(); player.removeAttribute('src'); player.load();
  if (panel.open) panel.close(); show('menu'); $('#status').textContent = ''; $('#retry').hidden = true;
  $('#start').disabled = !lesson.value; latest=historyStore.latestRuns();
}
$('#back-menu').onclick = $('#close-picker').onclick = menu;
if ($('#history-back')) $('#history-back').onclick = menu;
if ($('#menu-history')) $('#menu-history').onclick = () => {
  show('history');
  window.QuickEarsHistory?.renderHistoryView(undefined,openHistoryLesson);
};
if ($('#history-profile')) $('#history-profile').onchange = (e) => {
  window.QuickEarsHistory?.renderHistoryView(e.target.value,openHistoryLesson);
};
$('#open-picker').onclick = $('#done').onclick = () => { const slug = lesson.value;
latest=historyStore.latestRuns(); populate(2);
if (slug) lesson.value = slug;
show('picker'); updatePickerActions();
topic.focus(); };
function groupOf(item) {
  const cam = item.title.match(/^(Cam\d+)\s*-\s*(Test\s*\d+)/i);
  if (cam) return [cam[1].replace('Cam','Cambridge '),cam[2]];
  return [t('Other IELTS lessons'),item.title.split(/\s*-\s*Part\b/i)[0]];
}
function options(select,items) {select.replaceChildren(...items.map(([value,text])=>new Option(select===topic?t(text):text,value)));}
function populate(stage=0) {
  let rows = catalog.filter(row=>row.topic===topic.value);
  const grouped = topic.value==='ielts-listening';
  $('#groups').hidden = !grouped;
  if (grouped) {
    if (stage===0) options($('#book'),[...new Set(rows.map(x=>groupOf(x)[0]))].map(x=>[x,x]));
    rows=rows.filter(x=>groupOf(x)[0]===$('#book').value);
    if (stage<2) options($('#test'),[...new Set(rows.map(x=>groupOf(x)[1]))].map(x=>[x,x]));
    rows=rows.filter(x=>groupOf(x)[1]===$('#test').value);
  }
  const statusMap = window.QuickEarsHistory?.getProfileLessonStatusMap() || new Map();
  options(lesson,rows.map(x=>{
    const rawTitle = [x.level,x.title,x.detail].filter(Boolean).join(' · ');
    const prefix = window.QuickEarsHistory?.formatStatusPrefix(statusMap.get(x.slug)) || '';
    return [x.slug, prefix + rawTitle];
  }));
  lesson.disabled = !rows.length; updatePickerActions();
}
topic.onchange=()=>populate(); $('#book').onchange=()=>populate(1); $('#test').onchange=()=>populate(2);
function openHistoryLesson(slug) {
  const item = catalog.find(row=>row.slug===slug);
  if (!item) { $('#status').textContent=t('This lesson is unavailable.'); return; }
  latest=historyStore.latestRuns();
  selectLesson(item); show('picker'); lesson.focus();
}
function openSelectedLesson() {
  const run = historyStore.latestRuns().get(lesson.value);
  if (run && !confirmRestart()) return;
  loadLesson(true);
}
function confirmRestart() {
  return window.confirm(t('Start again from sentence 1? The new attempt will replace the progress shown for this lesson.'));
}
async function loadLesson(startOver = false) {
  const id=++ticket, slug=lesson.value;
  $('#retry').hidden=true; $('#start').disabled=true; $('#continue-lesson').disabled=true;
  $('#retry').onclick=()=>{if (slug===lesson.value) loadLesson(startOver);};
  $('#status').textContent=t('Loading lesson…');
  try {
    const name = encodeURIComponent(slug);
    const packed = packedLessons.has(slug);
    let res = await fetch(packed ? './lesson-packs/' + name + '.json' : './api/lesson/' + name);
    if (!res.ok && localPreview && (packed || res.status === 502) && id === ticket) {
      res = await fetch('./api/lesson/' + name, {cache:'no-store'});
    }
    if(!res.ok) throw Error();
    const rows=await res.json();
    if(!Array.isArray(rows)||!rows.length) throw Error();
    if(id!==ticket || slug!==lesson.value) return;
    parts=rows; index=0; signature=lessonSignature(rows); carry=emptyCarry();
    records=parts.map(()=>newRecord());
    const rawTitle = lesson.selectedOptions[0]?.text || '';
    const cleanTitle = window.QuickEarsHistory?.cleanLessonTitle(rawTitle) || rawTitle;
    $('#title').textContent = cleanTitle;
    $('#source').href='https://dailydictation.com/exercises/'+topic.value+'/'+slug+'/listen-and-type';
    const saved = historyStore.latestRuns().get(slug);
    if (startOver || !restoreProgress(saved)) {
      if (!startOver && historyStore.resumable(saved) &&
          !window.confirm(t('This lesson has changed and the saved position cannot be restored. Start again from sentence 1?'))) {
        $('#status').textContent=t('Saved progress kept.');
        return;
      }
      historyStore.tracker.startNewRun(topic.value, slug, cleanTitle, parts.length);
      show('exercise'); showPart(); saveProgress();
    }
  } catch {
    if(id!==ticket || slug!==lesson.value) return;
    $('#status').textContent=t('Couldn’t load the lesson. Check your connection or choose another lesson.');
    if(localPreview && location.port==='8000') {
      const link=document.createElement('a'), url=new URL(location.href);
      url.port='8011';url.searchParams.set('lesson',slug);
      link.href=url.href;link.textContent=t('Open in the local app');$('#status').append(' ',link);
    }
    $('#retry').hidden=false;
  } finally { if(id===ticket) updatePickerActions(); }
}
function newRecord() {
  return {attempts:0,first:false,correct:false,heard:false,repeated:false,ended:false,skipped:false};
}
const translations=new Map();
async function translatePart() {
  const row=parts[index], label=$('#translation');
  const record=records[index];
  if(scene!=='exercise'||!record?.correct)return;
  label.lang=language;label.hidden=false;label.textContent=t('Translating…');
  let pending=translations.get(row.answer);
  if(!pending){
    const params=new URLSearchParams({q:row.answer,langpair:language==='zh'?'en|zh-CN':'en|vi'});
    pending=fetch('https://api.mymemory.translated.net/get?'+params,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
      .then(async res=>{
        if(!res.ok)throw Error();
        const data=await res.json();
        if(Number(data.responseStatus)!==200 || !data.responseData?.translatedText)throw Error();
        return data.responseData.translatedText;
      });
    translations.set(row.answer,pending);
  }
  try {
    const translated=await pending;
    if(scene==='exercise' && record===records[index]){label.lang=language==='zh'?'zh-Hans':'vi';label.textContent=translated;}
  }catch{
    translations.delete(row.answer);
    if(scene==='exercise' && record===records[index])label.textContent=t('Translation temporarily unavailable.');
  }
}
// A delayed play() rejection must never replace the status of the next sentence.
let playRequest = 0;
function stopAudio() {
  playRequest++;
  player.pause();
  main.dataset.playing = 'false';
}
// Keep the short check cue separate from the speaker's voice and lesson volume.
let soundContext, cue;
function checkCue(correct) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!player.paused || !AudioCtx || !window.SpaceEffects?.gain()) return;
  try {
    soundContext ??= new AudioCtx();
    const ctx = soundContext;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    cue?.stop();
    const tone = ctx.createOscillator();
    const gain = ctx.createGain(), now = ctx.currentTime;
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(correct ? 660 : 294, now);
    tone.frequency.setValueAtTime(correct ? 988 : 220, now + 0.045);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    tone.connect(gain).connect(window.SpaceEffects.output(ctx));
    tone.start(now);
    tone.stop(now + 0.14);
    cue = tone;
    tone.onended = () => { if (cue === tone) cue = null; };
  } catch { /* Sound effects are optional on browsers without Web Audio. */ }
}
async function playAudio() {
  if (scene !== 'exercise' || panel.open) return;
  cue?.stop();
  const request = ++playRequest;
  $('#status').textContent = '';
  try {
    if (player.playbackRate !== playbackRate) player.playbackRate = playbackRate;
    await player.play();
  } catch (error) {
    if (request !== playRequest || player.error || error?.name === 'AbortError') return;
    main.dataset.playing = 'false';
    $('#status').textContent = t('Audio couldn’t play. Press Replay to try again.');
  }
}
player.onpause=()=>{main.dataset.playing='false';};
player.onplaying=()=>{
  const r=records[index];if(scene!=='exercise'||!r||panel.open||player.paused)return;
  main.dataset.playing='true';
  $('#status').textContent='';
  if(r.ended && !r.correct)r.repeated=true;
  r.ended=false;r.heard=true;
  saveProgress();
};
player.onended=()=>{
  main.dataset.playing='false';
  if(scene==='exercise' && records[index]) {records[index].ended=true;saveProgress();}
};
player.ontimeupdate=()=>{const r=records[index];if(r && !player.seeking)r.lastTime=player.currentTime;};
player.onseeking=()=>{
  const r=records[index];
  if(r?.heard&&!r.correct && player.currentTime+0.15<(r.lastTime||0))r.repeated=true;
};
$('#replay').onclick=()=>{
  if (scene !== 'exercise' || panel.open) return;
  const r=records[index];
  if(r.heard&&!r.correct)r.repeated=true;
  if (player.error) player.load();
  player.currentTime=0;
  playAudio();
  focusAnswer();
};
// Trigger on release so Ctrl+C, Ctrl+V and other shortcuts keep their usual behavior.
let ctrlAlone = false;
window.addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.repeat && (scene === 'exercise' || scene === 'summary') && !panel.open) {
    event.preventDefault();
  }
  if (event.repeat) return;
  ctrlAlone = event.key === 'Control' && !event.altKey && !event.shiftKey &&
    !event.metaKey && scene === 'exercise' && !panel.open;
});
window.addEventListener('keyup', event => {
  if (event.key !== 'Control') return;
  if (ctrlAlone && scene === 'exercise' && !panel.open) $('#replay').click();
  ctrlAlone = false;
});
window.addEventListener('blur', () => { ctrlAlone = false; });
function focusAnswer() {
  (records[index].correct ? next : input).focus();
}
function renderActions() {
  const complete = records[index].correct;
  main.dataset.completed = String(complete);
  input.readOnly = complete;
  for (const button of [skip, check]) button.hidden = button.disabled = complete;
  next.hidden = next.disabled = !complete;
  if (complete) {
    result.textContent = t('Correct!');
    translatePart();
  }
  focusAnswer();
}
function showPart(draft = '') {
  $('#status').textContent='';
  $('#translation').hidden=true;$('#translation').textContent='';
  input.value=draft;result.replaceChildren();
  $('#position').textContent=t('Sentence')+' '+(index+1)+' / '+parts.length;
  $('#sentence-progress').max=parts.length;
  $('#sentence-progress').value=index+1;
  $('#next-label').textContent=t(index+1===parts.length || (index+1)%blockSize===0 ? 'View results':'Next sentence');
  player.src=parts[index].audio;
  renderActions();
  // Reopening an already answered sentence is review, not a new prompt.
  if (!records[index].correct) playAudio();
}
const blockSize = 20;
function stats(rows, previous = emptyCarry()) {
  const green = previous.first + rows.filter(r => r.correct && r.first).length;
  const yellow = previous.replayed + rows.filter(r => r.correct && !r.first).length;
  const red = previous.skipped + rows.filter(r => r.skipped).length;
  const counts = [green, yellow, red];
  const labels = ['🟢 '+t('Within 3 tries'), '🟡 '+t('After 3 tries'), '🔴 '+t('Skipped')];
  const percentages = counts.map(count => 100 * count / rows.length);
  const text = labels.map((label,i) => label+': '+counts[i]+'/'+rows.length+' ('+Math.round(percentages[i])+'%)').join(' · ');
  return {percentages, text};
}
function advance() {
  if (scene !== 'exercise' || panel.open || !(records[index].correct || records[index].skipped)) return;
  stopAudio();
  index++;
  const final = index === parts.length;
  if (!final && index % blockSize !== 0) { showPart(); saveProgress(); return; }
  renderSummary(final); saveProgress(final);
}
function renderSummary(final) {
  show('summary');
  $('#status').textContent='';
  const blockStart = Math.floor((index-1)/blockSize)*blockSize;
  const cumulative = blockStart < carry.first + carry.replayed + carry.skipped;
  const block = cumulative ? stats(records.slice(0,index),carry) : stats(records.slice(blockStart,index));
  const range = t('Sentences')+' '+(cumulative ? 1 : blockStart+1)+'–'+index;
  const summary = final ? stats(records,carry) : block;
  $('#summary-title').textContent = final ? t('Lesson results') : range;
  summary.percentages.forEach((value,i) => $('#bar').children[i].style.width=value+'%');
  $('#bar').setAttribute('aria-label',summary.text);
  $('#scores').textContent = summary.text;
  $('#last-block').hidden = !final || blockStart === 0;
  $('#last-block').textContent = range+' · '+block.text;
  $('#continue').hidden = final;
  $('#continue').textContent = t('Continue from sentence')+' '+(index+1);
  $('#restart').hidden = $('#done').hidden = !final;
  (final ? $('#restart') : $('#continue')).focus();
}
$('#continue').onclick = () => {show('exercise');showPart();saveProgress();};
function norm(w){return w.toLowerCase().normalize('NFKC').replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}']/gu,'');}
function words(s){return s.trim().split(/\s+/).filter(w=>norm(w));}
function showHint(target, wrong) {
  result.replaceChildren();
  target.forEach((word, i) => {
    if (i) result.append(' ');
    if (i === wrong) {
      const hint = document.createElement('strong');
      hint.textContent = word;
      result.append(hint);
    } else result.append(wrong === -1 || i < wrong ? word : '***');
  });
}
function feedback() {
  const target = words(parts[index].answer), typed = words(input.value);
  const wrong = target.findIndex((word,i) => norm(word) !== norm(typed[i] || ''));
  const correct = wrong === -1 && typed.length === target.length;
  const record=records[index];
  if(typed.length) {
    checkCue(correct);
    if(correct) record.first=record.attempts < 3;
    record.attempts++; if(correct)record.correct=true;
  }
  if(typed.length || correct) saveProgress();
  if(correct && record.correct){renderActions();return;}
  focusAnswer();
  if (fullAnswer) result.textContent = parts[index].answer;
  else showHint(target, wrong);
  if (wrong === -1 && typed.length > target.length) result.append(' · '+t('Extra word')+': '+typed[target.length]);
}
function checkOrNext() {
  if (scene !== 'exercise' || panel.open || composing) return;
  if (records[index].correct) advance();
  else feedback();
}
let composing = false;
input.addEventListener('compositionstart', () => { composing = true; });
input.addEventListener('compositionend', () => { composing = false; });
input.addEventListener('blur', () => { composing = false; });
input.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || composing || e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) checkOrNext();
});
// Virtual keyboards can send just a line break without a keydown.
input.addEventListener('beforeinput', e => {
  if (e.isComposing || !['insertLineBreak','insertParagraph'].includes(e.inputType)) return;
  e.preventDefault();
  checkOrNext();
});
$('form').onsubmit=e=>{e.preventDefault();checkOrNext();};
input.oninput = () => { result.replaceChildren(); clearTimeout(pendingSave); pendingSave=setTimeout(flushProgress,200); };
next.onclick=()=>{if(records[index]?.correct)advance();};
skip.onclick=()=>{
  if(scene!=='exercise'||panel.open||records[index].correct)return;
  records[index].skipped=true;
  advance();
};
$('#start').onclick=openSelectedLesson;
$('#continue-lesson').onclick=()=>loadLesson();
$('#restart').onclick=()=>{
  if (!confirmRestart()) return;
  carry=emptyCarry();
  show('exercise');
  records=parts.map(()=>newRecord());
  index=0;
  const rawTitle = lesson.selectedOptions[0]?.text || '';
  const cleanTitle = window.QuickEarsHistory?.cleanLessonTitle(rawTitle) || rawTitle;
  window.QuickEarsHistory?.tracker.startNewRun(topic.value, lesson.value, cleanTitle, parts.length);
  showPart(); saveProgress();
};
player.onerror=()=>{
  if(scene!=='exercise'||!player.getAttribute('src'))return;
  main.dataset.playing='false';
  $('#status').textContent=t('Audio unavailable. Try Replay or open the original lesson.');
};
async function init(){
  try{
    const res = await fetch('./lessons.json');
    if (!res.ok) throw Error();
    catalog = await res.json();
    try {
      const available = await fetch('./lesson-packs/available.json');
      if (!available.ok) throw Error();
      packedLessons = new Set(await available.json());
    } catch (error) {
      if (!localPreview) throw error;
    }
    if (!localPreview) catalog = catalog.filter(item => packedLessons.has(item.slug));
    if (!catalog.length) throw Error();
    options(topic,Object.entries(names).filter(([key]) => catalog.some(item => item.topic === key)));
    topic.disabled=false;
    const requested=catalog.find(x=>x.slug===new URLSearchParams(location.search).get('lesson'));
    latest=historyStore.latestRuns();
    if(requested)selectLesson(requested); else populate();
  }catch{$('#status').textContent=t('Couldn’t load the lesson list.');}
}
init().finally(() => document.dispatchEvent(new Event('spacesuite:ready')));
