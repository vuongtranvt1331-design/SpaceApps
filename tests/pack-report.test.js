import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {collectPack,cloudPack,packHTML} from '../apps/vocabulary-test/js/pack-report.js';
import {applyTiming} from '../apps/vocabulary-test/js/test-time.js';

const dueAt=Date.UTC(2027,0,1);
function book() {
  return {key:'learner-book',owner:'Sample',title:'Reading',skill:'reading',created:dueAt-1000000,
    items:[1,2,3,4].map(n=>({key:'item-'+n,title:'Passage '+n,total:10,keyed:10,minutes:20,dueAt}))};
}
function row(n,correct,at=dueAt-2000){
  return {itemKey:'item-'+n,id:'attempt-'+n+'-'+at,started:at-50000,finished:at,elapsed:50,
    total:10,filled:10,keyed:10,correct,grade:correct,timeout:false,leaves:1,returns:1,
    details:[{answer:'Example',expected:'Key text',right:true}]};
}
const noDraft=()=>null;
const submitted=[row(1,9),row(2,8),row(3,7)];
test('a missing passage changes the denominator exactly at the deadline, not the completion count',()=>{
  const pack=book();
  const before=collectPack(pack,submitted,noDraft,dueAt-1);
  const after=collectPack(pack,submitted,noDraft,dueAt);
  assert.deepEqual([before.correct,before.graded,before.grade,before.missed,before.pct],[24,30,8,0,75]);
  assert.deepEqual([after.correct,after.graded,after.grade,after.missed,after.pct],[24,40,6,1,75]);
  assert.equal(before.rows[3].grade,null);
  assert.equal(after.rows[3].grade,0);
  assert.equal(after.rows[3].status,'missed');
  assert.equal(after.attemptCount,3);
  assert.equal(cloudPack(before).scoresAtCutoff[0].grade,6);
  assert.equal(cloudPack(after).lessons.length,4);
  assert.ok(!JSON.stringify(cloudPack(after)).includes('Key text'));
});
test('whole assignment, unequal weights, separate deadlines, no deadline and no submitted work',()=>{
  const pack=book();
  pack.items[3].dueAt=null;
  pack.items[1].keyed=5;
  pack.items[2].dueAt=dueAt+5;
  const zero=collectPack(pack,[],noDraft,dueAt);
  assert.equal(zero.grade,0);
  assert.equal(zero.graded,15);
  assert.equal(zero.missed,2);
  assert.equal(zero.final,false);
  const one=collectPack(pack,[row(1,9)],noDraft,dueAt);
  assert.equal(one.grade,6);
  assert.equal(one.rows[2].status,'pending');
  assert.equal(one.rows[3].grade,null);
  assert.equal(collectPack(pack,[],noDraft,dueAt-100).grade,null);
});
test('the latest submission counts once and the export retains historical attempts',()=>{
  const old=row(1,2,dueAt-80000);
  const pack=book(), history=[old,...submitted,row(4,9)];
  const result=collectPack(pack,history,noDraft,dueAt);
  assert.deepEqual([result.correct,result.graded,result.done,result.elapsed,result.leaves],[33,40,4,250,5]);
  assert.equal(collectPack(pack,history,noDraft,dueAt-1).final,true);
  assert.equal(result.rows[0].attempts.length,2);
  assert.equal(result.rows[0].last.id,submitted[0].id);
  assert.equal(cloudPack(result).attemptIds.length,5);
  const {window:w}=new JSDOM(packHTML(result));
  assert.equal(w.document.querySelectorAll('section[id]').length,4);
  assert.equal(w.document.querySelectorAll('#p1 .attempt').length,2);
  assert.ok(w.document.querySelector('#p1').textContent.includes('Key text'));
  w.close();
});
test('active work is never counted as an untouched assignment or given a preview of answer keys',()=>{
  const pack=book();
  const draft=id=>id==='item-4'?{
    attemptId:'active',started:dueAt-40000,answers:{'0-0':'<svg onload=alert(1)>'},active:0,
    snapshot:{correct:1},leaves:0,returns:0}:null;
  const summary=collectPack(pack,submitted,draft,dueAt-1);
  assert.equal(summary.rows[3].status,'working');
  assert.equal(summary.rows[3].grade,null);
  const forecast=cloudPack(summary).scoresAtCutoff[0];
  assert.equal(forecast.correct,25);
  assert.deepEqual(forecast.zeros,[]);
  pack.title='</title><script>throw Error()</script>';
  pack.owner='<img src=x>';
  const {window:w}=new JSDOM(packHTML(summary));
  assert.equal(w.document.querySelectorAll('script,svg,img').length,0);
  assert.ok(!w.document.querySelector('#p4').textContent.includes('Key text'));
  w.close();
});
test('one source never consumes submissions from a second copy with a different item key',()=>{
  const pack=book();
  pack.items[0].paperId='repeat';
  const history=[{...row(1,10),itemKey:'other-file',paperId:'repeat'}];
  assert.equal(collectPack(pack,history,noDraft,dueAt).done,0);
});
test('two minutes per reading question; listening rounds up once after adding the minute',async()=>{
  const read=await applyTiming(null,{skill:'reading',total:13,durationMinutes:3});
  assert.equal(read.durationMinutes,26);
  for(const [seconds,minutes] of [[[60],2],[[60.01],3],[[612],12],[[59,61],3],[[15,15,15,15],2]]) {
    const lesson=await applyTiming(null,{skill:'listening',tracks:seconds,durationMinutes:77},null,(_,s)=>s);
    assert.equal(lesson.durationMinutes,minutes);
  }
  await assert.rejects(applyTiming(null,{skill:'listening',tracks:[1]},null,()=>NaN));
  assert.equal((await applyTiming(null,{skill:'reading',total:4},{started:1,limit:300})).durationMinutes,5);
});
