import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {parseDeadline,readPaper,assignments,scorePaper} from '../apps/vocabulary-test/js/paper-format.js';
import {readPackage} from '../apps/vocabulary-test/js/listening-format.js';

const deadline='2027-01-02T21:00:00+07:00';
function sample() {
  return {format:'space-test-v1',id:'week-1',skill:'reading',durationMinutes:15,deadline,title:'Four readings',
    sections:['one','two','three','four'].map((name,i)=>({
      title:name,passage:'Passage '+name,
      groups:[{type:'short',rows:['Write {{'+(i+1)+'}}.'],keys:[name],instruction:'One word.'}]
    }))};
}
test('deadline has an explicit zone, including strict month, day and hour checks',()=>{
  assert.equal(parseDeadline(deadline),Date.parse('2027-01-02T14:00Z'));
  assert.equal(parseDeadline(undefined),null);
  for(const invalid of [null,0,'','2027-01-02','2027-01-02T11:10','2027-02-29T15:13Z','2027-05-07T24:10Z','2027-01-02T09:00+15:00']) {
    assert.throws(()=>parseDeadline(invalid));
    assert.throws(()=>readPackage(JSON.stringify({questions:[],deadline:invalid}),()=>{}));
  }
});
test('a book gives each passage a fresh answer sheet, ID, timing and score',()=>{
  const data=sample();
  data.sections[1].durationMinutes=5;
  data.sections[1].deadline='2027-01-01T08:00Z';
  data.sections[2].deadline='2027-03-09T08:00Z';
  data.sections[3].groups[0].rows=['Write {{1}}.'];
  const set=assignments(readPaper(data));
  assert.equal(set.length,4);
  assert.equal(new Set(set.map(lesson=>lesson.id)).size,4);
  assert.deepEqual(set.map(lesson=>lesson.durationMinutes),[2,2,2,2]);
  assert.equal(set[1].dueAt,Date.parse(data.sections[1].deadline));
  assert.equal(set[2].dueAt,Date.parse(deadline));
  for(const lesson of set){
    assert.equal(lesson.total,1);
    assert.equal(lesson.tracks.length,1);
    assert.equal(lesson.tracks[0].groups[0].rows[0][0],'Write {{1}}.');
    assert.equal(lesson.tracks[0].questions[0].num,1);
    assert.equal(scorePaper(lesson,{'0-0':lesson.tracks[0].title}).grade,10);
  }
});
test('a combined test keeps its original numbering and a common clock',()=>{
  const data=sample();
  data.mode='combined';
  const [paper]=assignments(readPaper(data));
  assert.equal(paper.total,4);
  assert.equal(paper.tracks[3].questions[0].num,4);
  data.sections[1].deadline=deadline;
  assert.throws(()=>readPaper(data));
  data.mode='independent';
  data.sections[1].durationMinutes=-1;
  assert.throws(()=>readPaper(data));
});
function open(t,online=false){
  const read=file=>readFileSync(new URL('../apps/vocabulary-test/'+file,import.meta.url),'utf8');
  const {window:w}=new JSDOM(read('index.html'),{url:'https://local.test/',runScripts:'outside-only'});
  t.after(()=>w.close());
  const sent=[];
  w.SpaceSuite={profile:()=>online?'Student A':''};
  w.fetch=async(url,req)=>{sent.push({url,fields:JSON.parse(req.body).fields});return {ok:true};};
  for(const name of ['test-tools','result-sync','test-records'])w.eval(read('js/'+name+'.js'));
  return {w,sent,r:w.TestRecords};
}
const data={title:'Book · One',kind:'Reading',total:1,filled:1,correct:1,grade:10,keyed:1,
  paperId:'week-1-p1',details:[{answer:'blue',right:true,expected:'blue / sky',type:'short'}]};
test('submitting a dormant lesson uses the earlier deadline without detaching the current attempt',t=>{
  const {w,r}=open(t);
  const now=Date.parse(deadline);
  w.Date.now=()=>now-12345;
  const first=r.timing(600,null,now);
  const second=r.timing(120,null,now+900000);
  r.remember('book2',second);
  r.begin(second,()=>{},()=>{});
  w.Date.now=()=>now+6000;
  const row=r.complete(first,data);
  assert.equal(row.finished,now);
  assert.equal(row.elapsed,12);
  assert.equal(r.last().id,'book2');
  w.dispatchEvent(new w.Event('pagehide'));
  assert.equal(second.leaves,1);
  assert.equal(r.endsAt(second),second.started+120000);
});
test('away and final snapshots stay attached to the original ID and omit the answer key',async t=>{
  const {w,r,sent}=open(t,true);
  const attempt=r.timing(600);
  const save=()=>r.checkpoint(attempt,{...data,answers:['blue']});
  r.begin(attempt,save,()=>{});
  r.remember('book1',attempt);
  save();
  w.dispatchEvent(new w.Event('pagehide'));
  await new Promise(resolve=>setTimeout(resolve,10));
  const first=sent.find(item=>item.url.endsWith('test_progress_v1/'+attempt.attemptId));
  assert.equal(first.fields.status.stringValue,'away');
  assert.equal(first.fields.correct.integerValue,'1');
  assert.equal(first.fields.answers.arrayValue.values[0].stringValue,'blue');
  w.dispatchEvent(new w.Event('pageshow'));
  r.complete(attempt,data);
  assert.equal(r.last(),null);
  assert.equal(sent.filter(s=>s.fields.status?.stringValue==='submitted').length,1);
  assert.equal(sent.filter(s=>s.url.includes('test_results_v1')).length,1);
  assert.ok(!JSON.stringify(sent).includes('blue / sky'));
});

test('a confirmed submission cannot be reopened in a fresh browser with the same name and paper',async t=>{
  const {webcrypto}=await import('node:crypto');
  const confirmed=new Set();
  function browser(){
    const {w,r}=open(t,true);
    Object.defineProperty(w.crypto,'subtle',{value:webcrypto.subtle});
    w.TextEncoder=TextEncoder;
    w.fetch=async(url,req)=>{
      const {fields}=JSON.parse(req.body);
      if(!url.includes('test_receipts_v1/'))return {ok:true};
      assert.match(url,/test_receipts_v1\/[a-f0-9]{64}$/);
      assert.deepEqual(Object.keys(fields),['submitted']);
      if(fields.submitted.booleanValue)confirmed.add(url);
      else if(confirmed.has(url))return {ok:false,status:403};
      return {ok:true};
    };
    return {w,r};
  }
  const {w,r}=browser();
  const receipt='same-paper:0';
  await r.permit('original',receipt);
  const attempt=r.timing(600);
  assert.equal(await w.TestResultSync.send('Student A',{...data,...attempt,id:attempt.attemptId,
    finished:Date.now(),elapsed:0,itemKey:'original',receipt}),true);
  assert.equal(confirmed.size,1);
  const next=browser();
  await assert.rejects(next.r.permit('renamed',receipt),/đã nộp/);
  await next.r.permit('next-lesson','same-paper:1');
  assert.equal(await next.w.TestResultSync.slot('Student B',receipt),'ok');
  Object.defineProperty(next.w.navigator,'onLine',{value:false});
  await assert.rejects(next.r.permit('new',receipt),/kết nối/);
  await open(t,false).r.permit('guest',receipt);
});
