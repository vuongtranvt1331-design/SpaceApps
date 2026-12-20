import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const {JSDOM} = createRequire(import.meta.url)('jsdom');
const read = file => readFile(new URL('../apps/'+file, import.meta.url), 'utf8');
const html = await read('companion/index.html');
const tools = await read('vocabulary-test/js/test-tools.js');
const exam = await read('vocabulary-test/js/exam.js');
const subjects = ['cung-cap-dien','quan-ly-du-toan-dien','van-hanh-he-thong-dien','tu-dong-hoa-tbd'];
const bankPath = slug => 'vocabulary-test/assets/'+slug+'.json';
const banks = new Map();
for (const slug of [...subjects,'internet-tmdt']) {
  banks.set(slug, JSON.parse(await read(bankPath(slug))));
}
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const storageKey = 'spacesuite:internet-exam:v1:test';
const now = Date.UTC(2026,11,20,12);

// Exercise the same scripts as the page. Only bundled bank fixtures can be fetched.
async function open(t, {saved, fixture, profile='test'}={}) {
  const dom = new JSDOM(html,{url:'https://example.test/base/apps/companion/', runScripts:'outside-only'});
  t.after(() => dom.window.close());
  const w = dom.window, el = id => w.document.getElementById(id), fetches = [];
  w.scrollTo = () => {};
  w.Date.now = () => now;
  let seed = 31;
  w.Math.random = () => (seed=seed*16807%2147483647)/2147483647;
  w.SpaceSuite = {profile:()=>profile, ready(){}};
  w.HTMLDialogElement.prototype.showModal = function(){this.open=true;};
  w.HTMLDialogElement.prototype.close = function(){this.open=false;};
  if (saved) w.sessionStorage.setItem(storageKey, JSON.stringify(saved));
  w.fetch = async path => {
    fetches.push(path);
    const key = [...banks.keys()].find(slug => path === '../'+bankPath(slug));
    return {ok:!!key,json:async () => key==='internet-tmdt' ? banks.get(key) : fixture || banks.get(key)};
  };
  w.eval(tools);
  w.eval(exam);
  await settle();
  return {
    el, fetches,
    snapshot:()=>JSON.parse(w.sessionStorage.getItem(storageKey)),
    change:async slug=>{
      el('bankSelect').value=slug;
      el('bankSelect').dispatchEvent(new w.Event('change'));
      await settle();
    },
    choose:(field,value)=>el(field).querySelector('button[value="'+value+'"]').click(),
    key:key=>w.document.body.dispatchEvent(new w.KeyboardEvent('keydown',{key,bubbles:true})),
    finish:()=>{el('btnOpenSubmitModal').click();el('btnConfirmFinalSubmit').click();}
  };
}

for (const slug of subjects) {
  test('Companion subject, section selection and restoration · '+slug,async t=>{
    const bank=banks.get(slug);
    const eligible=bank.questions.filter(q=>!q.excluded);
    assert.equal(new Set(eligible.map(q=>q.sourceId)).size,eligible.length);
    for (const q of eligible) {
      assert.ok(q.question.trim()&&Number.isInteger(q.chapter)&&q.chapter>0);
      assert.ok(q.options.length>=2&&q.options.length<=6);
      assert.deepEqual(q.options.map(o=>o.key),Array.from('ABCDEF'.slice(0,q.options.length)));
      assert.ok(q.options.every(o=>o.text?.trim()||o.image));
      const keys=[q.correctAnswers??q.correctAnswer].flat();
      assert.ok(keys.length&&keys.every(k=>q.options.some(o=>o.key===k)));
    }
    const ui=await open(t);
    await ui.change(slug);
    assert.equal(ui.el('status').textContent,'');
    assert.equal(ui.el('examCodeDisplay').textContent,bank.testTitle);
    const ids=[...new Set(eligible.map(q=>q.chapter))];
    assert.equal(ui.el('chapterChoices').children.length,ids.length+1);
    if (ids.length>1) ui.choose('chapterChoices',ids[0]);
    ui.el('btnStart').click();
    assert.equal(ui.el('exam').hidden,false);
    const draft=ui.snapshot();
    assert.equal(draft.source,slug);
    assert.deepEqual(draft.chapters,[ids[0]]);
    assert.ok(draft.ids.every(id=>eligible.some(q=>q.chapter===ids[0]&&q.sourceId===id)));
    ui.key('A');
    ui.el('btnFlagQuestion').click();
    const saved=ui.snapshot();
    const restored=await open(t,{saved});
    assert.deepEqual(restored.fetches,['../'+bankPath(slug)]);
    assert.equal(restored.el('bankSelect').value,slug);
    assert.deepEqual(restored.snapshot(),saved);
    assert.equal(restored.el('btnFlagQuestion').getAttribute('aria-pressed'),'true');
    restored.finish();
    assert.equal(restored.snapshot(),null);
    assert.equal(restored.el('reviewListContainer').children.length,draft.ids.length);
    restored.el('btnRestartExam').click();
    assert.deepEqual(restored.snapshot().chapters,draft.chapters);
    assert.ok(restored.snapshot().answers.every(a=>a===null));
  });
}

test('Shared stems keep distinct answer sets. A 20-question section is still playable.',async t=>{
  const ui=await open(t);
  await ui.change('tu-dong-hoa-tbd');
  ui.choose('chapterChoices',1);
  ui.choose('sizeChoices',20);
  ui.el('btnStart').click();
  const ids=ui.snapshot().ids;
  assert.equal(ids.length,20);
  assert.ok(ids.includes(16)&&ids.includes(17));
  ui.finish();
  ui.el('btnSetup').click();
  ui.choose('chapterChoices','all');
  ui.choose('sizeChoices',50);
  ui.el('btnStart').click();
  assert.equal(new Set(ui.snapshot().ids).size,50);
});

test('Contact symbols display in both views and letter-suffixed source IDs survive reload',async t=>{
  const source='tu-dong-hoa-tbd', bank=banks.get(source);
  const ids=[42,43,44,45,'184a','184b',16,17,46,47];
  const saved={source,ids,chapters:[1,2,6],minutes:null,deadline:now+600000,index:0,
    flags:Array(10).fill(false),answers:Array(10).fill(null),marks:[[0]]};
  const ui=await open(t,{saved});
  assert.deepEqual(ui.snapshot().ids,ids);
  assert.equal(ui.el('qPromptText').querySelectorAll('.marked').length,1);
  for(let i=0;i<4;i++){
    const images=ui.el('optionsGrid').querySelectorAll('img');
    assert.equal(images.length,4);
    for(const image of images)assert.match(image.src,/^data:image\/png;base64,/);
    ui.key(bank.questions.find(q=>q.sourceId===ids[i]).correctAnswer);
    ui.key('ArrowRight');
  }
  ui.finish();
  assert.equal(ui.el('resScoreVal').textContent,'4');
  assert.equal(ui.el('reviewListContainer').querySelectorAll('img').length,16);
  assert.match(ui.el('reviewListContainer').textContent,/Câu gốc 184b/);
  const other=await open(t,{saved,profile:'other'});
  assert.equal(other.el('exam').hidden,true);
});

test('Short sections support 2–6 options, exact multiple selection, and formula signs',async t=>{
  const fixture={testTitle:'Kỹ thuật điện',chapterLabel:'Phần',questions:[2,3,4,5,6].map((n,i)=>({
    sourceId:i+1,page:1,chapter:1,question:i===0?'P=U+I':i===1?'P=U-I':'Mạch '+i,
    options:Array.from('ABCDEF'.slice(0,n),key=>({key,text:key})),
    ...(n===6?{correctAnswers:['F','A']}:{correctAnswer:'B'})
  }))};
  fixture.questions.push({...fixture.questions[0],sourceId:6},{excluded:true});
  const ui=await open(t,{fixture});
  await ui.change('cung-cap-dien');
  ui.el('btnStart').click();
  const {ids}=ui.snapshot();
  assert.equal(ids.length,5);
  for(const [i,id] of ids.entries()){
    ui.el('paletteGrid').children[i].click();
    const n=fixture.questions[id-1].options.length;
    assert.equal(ui.el('optionsGrid').children.length,n);
    if(n===6){
      ui.key('6');ui.key('A');ui.key('A');
      assert.equal(ui.snapshot().answers[i],'F');
      ui.key('1');
      assert.equal(ui.snapshot().answers[i],'AF');
    } else {
      ui.key('B');ui.key('F');
      assert.equal(ui.snapshot().answers[i],'B');
    }
  }
  const saved=ui.snapshot(), restored=await open(t,{saved,fixture});
  assert.deepEqual(restored.snapshot(),saved);
  restored.finish();
  assert.equal(restored.el('grade').textContent,'10');
  restored.el('btnRestartExam').click();
  restored.el('paletteGrid').children[restored.snapshot().ids.indexOf(5)].click();
  restored.key('A');
  restored.finish();
  assert.equal(restored.el('resWrongVal').textContent,'1');
  assert.equal(restored.el('resUnansweredVal').textContent,'4');
  assert.equal(restored.el('reviewListContainer').querySelectorAll('.correct').length,6);
  restored.el('btnSetup').click();
  await restored.change('internet');
  assert.equal(restored.el('sizeChoices').children.length,5);
  assert.equal(restored.el('timeValue').textContent,'Mặc định · 10 phút');
});
