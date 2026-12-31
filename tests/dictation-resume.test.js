import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require = createRequire(process.env.LEXICALSPACE_TEST_MODULES || import.meta.url);
const {JSDOM} = require('jsdom');
const file = name => readFileSync(new URL('../apps/quick-ears/' + name, import.meta.url), 'utf8');
const item = {topic:'english-conversations',slug:'fixture',title:'Fixture'};
const rows = Array.from({length:21}, (_,i)=>({answer:'word '+i,audio:'https://example.org/'+i+'.mp3'}));

async function open(storage = {}, profile = 'A') {
  const dom = new JSDOM(file('index.html'), {url:'https://suite.example/apps/quick-ears/',runScripts:'outside-only'});
  const w = dom.window;
  Object.entries(storage).forEach(([k,v])=>w.localStorage.setItem(k,v));
  w.sessionStorage.setItem('ls_active_profile',profile);
  const plays = [];
  w.HTMLMediaElement.prototype.pause = () => {};
  w.HTMLMediaElement.prototype.play = async function() { plays.push(this.src); };
  w.fetch = async url => ({ok:true,json:async()=>url==='./lessons.json' ? [item] :
    url.endsWith('available.json') ? [item.slug] : url.includes('translated.net') ? {responseStatus:500} : rows});
  w.eval(file('i18n.js'));w.eval(file('history.js'));w.eval(file('practice.js'));
  await new Promise(r=>setTimeout(r,0));
  return {dom,w,plays,el:id=>w.document.getElementById(id)};
}

const settle = () => new Promise(resolve => setTimeout(resolve,0));
async function practice(storage, resume=false) {
  const app = await open(storage);
  app.el('open-picker').click();
  app.el(resume ? 'continue-lesson' : 'start').click();
  await settle();
  return app;
}

test('lesson speed changes in place, survives replay and autoplay, and shares settings with volume', async t=>{
  const {w,el,plays}=await practice({lexical_ui_language:'vi',quick_ears_settings:JSON.stringify({volume:63,fullAnswer:true})});
  t.after(()=>w.close());
  const audio=w.document.querySelector('audio'), rate=el('playback-rate');
  assert.equal(rate.getAttribute('aria-label'),'Tốc độ nghe');
  assert.deepEqual(Array.from(rate.options,o=>Number(o.value)),[.8,.85,.9,1]);
  assert.equal(rate.value,'1');
  audio.currentTime=1.25;
  for (const speed of [.8,.9,1,.85]) {
    rate.value=String(speed);
    rate.dispatchEvent(new w.Event('change',{bubbles:true}));
    assert.equal(audio.playbackRate,speed);
    assert.equal(audio.defaultPlaybackRate,speed);
    assert.equal(audio.currentTime,1.25);
    assert.equal(audio.preservesPitch,true);
  }
  assert.deepEqual(plays,[rows[0].audio]);
  assert.equal(audio.volume,.63);
  el('volume').value=0;
  el('volume').dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.deepEqual(JSON.parse(w.localStorage.quick_ears_settings),{volume:0,fullAnswer:true,playbackRate:.85});
  const speeds=[];
  audio.play=async()=>speeds.push(audio.playbackRate);
  audio.playbackRate=1;
  el('replay').click();
  el('skip').click();
  assert.deepEqual(speeds,[.85,.85]);
  assert.equal(audio.src,rows[1].audio);
  const reopened=await open({quick_ears_settings:w.localStorage.quick_ears_settings});
  t.after(()=>reopened.w.close());
  assert.equal(reopened.el('playback-rate').value,'0.85');
  assert.equal(reopened.w.document.querySelector('audio').playbackRate,.85);
  assert.ok(reopened.w.document.querySelector('audio').muted);
  assert.ok(reopened.el('full-answer').checked);
});

test('unsupported saved speeds fall back to normal without discarding other preferences',async t=>{
  const {w,el}=await practice({quick_ears_settings:JSON.stringify({playbackRate:1.1,volume:27})});
  t.after(()=>w.close());
  assert.equal(el('playback-rate').value,'1');
  assert.equal(w.document.querySelector('audio').playbackRate,1);
  assert.equal(w.document.querySelector('audio').volume,.27);
});

test('autoplay and Enter operate on one sentence; a solved draft cannot be skipped after reopening', async t=>{
  const app=await practice({lexical_ui_language:'vi'});
  t.after(()=>app.w.close());
  const {w, el, plays}=app, answer=el('answer');
  const enter=init=>answer.dispatchEvent(new w.KeyboardEvent('keydown',{bubbles:true,cancelable:true,key:'Enter',...init}));
  assert.equal(w.document.activeElement,answer);
  assert.deepEqual(plays,[rows[0].audio]);
  assert.equal(el('position').textContent,'Câu 1 / 21');
  assert.equal(el('skip').hidden,false);
  answer.value=rows[0].answer;
  enter({isComposing:true});
  enter({repeat:true});
  assert.equal(el('next').hidden,true);
  enter();
  assert.equal(el('next').hidden,false);
  assert.equal(w.document.activeElement,el('next'));
  assert.ok(el('skip').hidden && el('skip').disabled);
  assert.ok(w.document.querySelector('form [type=submit]').hidden);
  el('skip').onclick();
  assert.equal(plays.length,1);
  const restored=await practice({...w.localStorage},true);
  t.after(()=>restored.w.close());
  assert.ok(restored.el('skip').hidden && restored.el('skip').disabled);
  assert.equal(restored.el('next').hidden,false);
  assert.equal(restored.plays.length,0);
  restored.el('replay').click();
  restored.el('next').click();
  restored.el('next').onclick();
  assert.deepEqual(restored.plays,[rows[0].audio,rows[1].audio]);
  assert.equal(restored.el('sentence-progress').value,2);
  assert.equal(restored.w.document.activeElement,restored.el('answer'));
  assert.equal(restored.el('skip').hidden,false);
  restored.el('skip').click();
  assert.equal(restored.plays.at(-1),rows[2].audio);
});

test('replay recovers blocked autoplay, stale rejections do not overwrite the next prompt', async t=>{
  const {w,el}=await open({lexical_ui_language:'zh',arcade_sound_muted:'true'});
  t.after(()=>w.close());
  const audio=w.document.querySelector('audio');
  let rejectOld;
  audio.play=()=>new Promise((_,reject)=>{rejectOld=reject;});
  el('open-picker').click();el('start').click();await settle();
  assert.equal(audio.volume,1);
  assert.equal(audio.muted,false);
  assert.equal(el('volume').parentElement.textContent.trim(),'');
  assert.equal(el('volume').getAttribute('aria-label'),'录音音量');
  audio.play=async()=>{};
  el('skip').click();
  rejectOld(new Error('stale'));await settle();
  assert.equal(el('status').textContent,'');
  audio.play=async()=>{throw new w.DOMException('blocked','NotAllowedError');};
  el('skip').click();await settle();
  assert.match(el('status').textContent,/重听/);
  audio.play=async()=>{};
  el('replay').click();
  assert.equal(el('status').textContent,'');
  for (const level of [0,36,100]) {
    el('volume').value=level;
    el('volume').dispatchEvent(new w.Event('input',{bubbles:true}));
    assert.equal(audio.muted,level===0);
    assert.equal(el('volume').getAttribute('aria-valuetext'),level+'%');
    assert.equal(el('volume').style.getPropertyValue('--level'),level+'%');
    assert.equal(w.document.querySelector('.volume-row span').dataset.commonGameIcon,level ? 'sound-on' : 'sound-off');
    assert.equal(audio.volume,level/100);
    assert.equal(JSON.parse(w.localStorage.getItem('quick_ears_settings')).volume,level);
    assert.equal(w.localStorage.getItem('arcade_sound_muted'),'true');
  }
});
test('draft, attempts, block recap and final result survive navigation under the right profile',async()=>{
  let app=await open();
  const click=id=>app.el(id).click();
  const submit=value=>{app.el('answer').value=value;app.w.document.querySelector('form').onsubmit({preventDefault(){}})};
  const reopen=async(profile='A')=>{
    app.w.dispatchEvent(new app.w.Event('pagehide'));
    const data={...app.w.localStorage};app.dom.window.close();app=await open(data,profile);
  };
  const enter=async id=>{click(id);await new Promise(r=>setTimeout(r,0));};
  try {
    click('open-picker');assert.deepEqual([...app.w.document.querySelector('.picker-actions').children].map(b=>b.id),['close-picker','continue-lesson','start']);assert.equal(app.el('continue-lesson').disabled,true);await enter('start');submit('wrong');submit('wrong');
    app.el('answer').value='draft';await reopen('B');assert.equal(app.el('continue-lesson').disabled,true);
    await reopen();click('open-picker');await enter('continue-lesson');assert.equal(app.el('answer').value,'draft');
    submit('word 0');click('next');submit('wrong');submit('wrong');submit('wrong');
    await reopen();click('open-picker');await enter('continue-lesson');submit('word 1');click('next');
    for(let i=2;i<20;i++)click('skip');
    assert.equal(app.el('summary-title').textContent,'Sentences 1–20');await reopen();click('open-picker');await enter('continue-lesson');
    assert.equal(app.el('summary').hidden,false);click('continue');assert.equal(app.el('position').textContent,'Sentence 21 / 21');
    click('skip');assert.equal(app.el('summary-title').textContent,'Lesson results');
    const runs=Object.keys(app.w.localStorage).filter(k=>k.startsWith('qe_run_'));
    assert.equal(runs.length,1);
    const run=JSON.parse(app.w.localStorage.getItem(runs[0]));
    assert.deepEqual([run.first,run.replayed,run.skipped,run.completed,run.checkpoint],[1,1,19,true,null]);
    await reopen();assert.equal(app.el('continue-lesson').disabled,true);
  }finally{app.dom.window.close();}
});

test('one row per lesson shows latest attempt; restart requires consent and cancellation preserves draft',async()=>{
  const old={profile:'A',slug:item.slug,topic:item.topic,title:'Fixture',start:'2025-01-01',total:21,first:21,replayed:0,skipped:0,completed:true};
  const partial={...old,start:'2025-02-01',first:5,completed:false};
  const app=await open({qe_run_1:JSON.stringify(old),qe_run_2:JSON.stringify(partial),qe_run_3:JSON.stringify({...old,profile:'B'})});
  const {w,el}=app;
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false};
  const settle=()=>new Promise(r=>setTimeout(r,0));
  try {
    el('menu-history').click();
    assert.equal(w.document.querySelectorAll('.history-item').length,1);
    assert.match(el('history-list').textContent,/5\/21/);
    w.document.querySelector('.history-item button').click();assert.equal(el('continue-lesson').disabled,false);assert.equal(el('picker').hidden,false);
    w.confirm=()=>false;el('start').click();assert.equal(el('picker').hidden,false);
    assert.equal(w.localStorage.length,3);el('continue-lesson').click();await settle();
    assert.equal(el('position').textContent,'Sentence 6 / 21');
    w.HTMLMediaElement.prototype.load=()=>{};el('back-menu').click();el('open-picker').click();el('start').click();
    w.confirm=()=>true;el('start').click();await settle();
    assert.equal(el('position').textContent,'Sentence 1 / 21');
    el('back-menu').click();el('menu-history').click();
    assert.equal(w.document.querySelectorAll('.history-item').length,1);
    assert.match(el('history-list').textContent,/0\/21/);
    el('history-profile').value='B';el('history-profile').dispatchEvent(new w.Event('change'));
    assert.match(el('history-list').textContent,/21\/21/);assert.equal(w.document.querySelector('.history-item button'),null);
  }finally{app.dom.window.close();}
});
