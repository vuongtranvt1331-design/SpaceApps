import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {readPackage,score} from '../apps/vocabulary-test/js/listening-format.js';
import {readPaper,displayAnswer,problem} from '../apps/vocabulary-test/js/paper-format.js';

const media = {mime:'audio/mpeg',base64:'SUQzBAAA'};
const picture = {mime:'image/png',base64:'iVBORw0KGgo='};
const options = [['A','Anna'],['D','Dan'],['H','Helen'],['J','Janet']];
const data = (...groups)=>({format:'space-test-v1',id:'sample-1',skill:'reading',title:'Trial',durationMinutes:42,
  sections:[{title:'Section 1',passage:'A. The first paragraph.\n\nB. The second.',groups}]});
const group = (type='short',extra={})=>({type,instruction:'Complete the answer.',rows:['Name {{1}}'],keys:['A'],...extra});
const grade = (g, ...answers)=>score(readPaper(data(g)),Object.fromEntries(answers.map((s,i)=>['0-'+i,s])));

test('IELTS types use the normal package loader and keep the fixed duration',()=>{
  for (const type of ['choice','matching','information','features','endings','headings','multi','tfng','ynng',
    'map','plan','diagram','form','notes','table','flow','sentence','short','summary']) {
    const g=group(type);
    if(['choice','matching','information','features','endings','multi'].includes(type))g.options=options;
    if(type==='multi')Object.assign(g,{rows:['{{1}} and {{2}}'],keys:['D','H']});
    if(type==='headings')Object.assign(g,{options:[['i','Day'],['iv','Night']],keys:['iv']});
    if(['map','plan','diagram'].includes(type))g.image=picture;
    if(type==='table')g.rows=[['Entry','Name'],['First','{{1}}']];
    if(type==='tfng')g.keys=['TRUE'];
    if(type==='ynng')g.keys=['NO'];
    const lesson=readPackage(JSON.stringify(data(g)));
    assert.equal(lesson.tracks[0].groups[0].type,type);
    assert.equal(lesson.durationMinutes,g.keys.length*2);
    assert.equal(grade(g,...g.keys).grade,10);
  }
});
test('Listening numbers are continuous while answer coordinates restart per part',()=>{
  const d=data(group());
  d.skill='listening';
  d.sections[0].audio=media;
  d.sections.push({audio:media,title:'Next',groups:[group('notes',{rows:['{{2}} & {{3}}'],keys:['Car','9']})]});
  const l=readPaper(d);
  assert.equal(l.tracks[1].questions[0].num,2);
  assert.equal(score(l,{'0-0':'A','1-0':'car','1-1':'9'}).correct,3);
  d.sections[1].groups[0].rows=['{{1}} {{2}}'];
  assert.throws(()=>readPaper(d),/liên tiếp/);
});
test('typed codes normalize only when permitted by the exercise',()=>{
  const parsed=t=>readPaper(data(group(t,{keys:['NG']}))).tracks[0].groups[0];
  assert.equal(displayAnswer(parsed('tfng'),' not   given '),'NG');
  assert.ok(problem(parsed('ynng'),'false'));
  assert.equal(grade(group('matching',{options,keys:['H']}),'h').correct,1);
  const {rows}=grade(group('choice',{options}),'C');
  assert.ok(rows[0][0].warning);
});
test('unordered codes earn credit per distinct answer with the correct explanation',()=>{
  const g=group('multi',{options,keys:['D','J'],rows:['{{1}} {{2}}'],explanations:['Dan','Janet']});
  const both=grade(g,'j','d');
  assert.equal(both.correct,2);
  assert.equal(both.rows[0][0].explanation,'Janet');
  assert.equal(grade(g,'J','j').correct,1);
  assert.equal(grade(g,'A','D').rows[0][0].expected,'J');
  assert.equal(grade({...g,type:'matching'},'J','D').correct,0);
});
test('unordered word answers handle overlapping alternatives without double credit',()=>{
  const g=group('short',{rows:['{{1}} and {{2}}'],keys:[['blue','sky'],['water','blue']],unordered:true});
  assert.equal(grade(g,'blue','sky').correct,2);
  assert.equal(grade(g,'water','water').correct,1);
  assert.equal(grade(g,'Blue','blue').correct,1);
});
test('letters, apostrophes, limits, missing keys and numbers retain their meaning',()=>{
  const g=group('form',{rows:['{{1}} {{2}} {{3}}'],keys:[["O'Neil",'Neil'],'£20',null],maxWords:1,maxNumbers:1});
  const result=grade(g,'O’NEIL','£20','foo');
  assert.equal(result.grade,10);
  assert.equal(result.filled,3);
  assert.equal(result.rows[0][2].right,null);
  const parsed=readPaper(data(g)).tracks[0].groups[0];
  assert.equal(problem(parsed,'£20 today'),'');
  assert.ok(problem(parsed,'20 15'));
  assert.ok(problem(parsed,'two words'));
});
test('fail before starting when answer order, codes, limits or media are inconsistent',()=>{
  for(const one of [group('x'),group('tfng'),group('form',{keys:[]}),group('short',{rows:['{{01}}']}),
    group('short',{rows:['{{1}} {{1}}']}), group('short',{rows:['{{5}}']}),group('multi',{options}),
    group('short',{maxWords:0}),group('map'),group('plan',{image:{file:'external.png'}}),
    group('table',{rows:[['Time','Name'],['{{1}}']]}),group('choice',{options,keys:['B']}),
    group('matching',{options:[['A','a'],['A','b']]}),group('multi',{options,keys:['A','A'],rows:['{{1}} {{2}}']})])
    assert.throws(()=>readPaper(data(one)));
  for(const patch of [{skill:'listening'},{durationMinutes:0},{durationMinutes:1.5},{durationMinutes:181}])
    assert.throws(()=>readPaper({...data(group()),...patch}));
});
const script = name=>readFileSync(new URL('../apps/vocabulary-test/js/'+name+'.js',import.meta.url),'utf8');
test('named attempt queue retries offline once per ID, guests stay local and source never travels',async()=>{
  const html=readFileSync(new URL('../apps/vocabulary-test/index.html',import.meta.url),'utf8');
  for (const username of ['Guest','Khách','','Lê QA']) {
    const {window:w}=new JSDOM(html,{url:'https://example.test',runScripts:'outside-only'});
    try {
      w.SpaceSuite={profile:()=>username};
      const sent=[],progress=[];
      w.fetch=async(url,opts)=>{
        if (opts.method==='PATCH') {
          progress.push([url,JSON.parse(opts.body).fields]);
          return {ok:true};
        }
        sent.push([url,JSON.parse(opts.body).fields]);
        return {ok:false,status:409,json:async()=>({error:{status:'ALREADY_EXISTS'}})};
      };
      Object.defineProperty(w.navigator,'onLine',{configurable:true,value:false});
      for(const file of ['test-tools','result-sync','test-records'])w.eval(script(file));
      const row=w.TestRecords.timing(600);
      w.TestRecords.complete(row,{title:'Unit test',kind:'Reading',total:1,keyed:1,filled:1,correct:0,grade:0,paperId:'x',
        details:[{type:'short',answer:'Mine',right:false,expected:'Hidden answer'}]});
      assert.equal(sent.length,0);
      Object.defineProperty(w.navigator,'onLine',{value:true});
      w.dispatchEvent(new w.Event('online'));
      await new Promise(resolve=>setTimeout(resolve,12));
      if(username==='Lê QA'){
        assert.equal(progress.length,1);
        assert.equal(progress[0][1].status.stringValue,'submitted');
        assert.equal(sent.length,1);
        assert.ok(sent[0][0].endsWith('documentId='+row.attemptId));
        assert.equal(sent[0][1].answers.arrayValue.values[0].mapValue.fields.answer.stringValue,'Mine');
        assert.ok(!JSON.stringify(sent).includes('Hidden answer'));
        assert.match(w.document.querySelector('#syncSummary').textContent,/Đã đồng bộ/);
      }else assert.equal(sent.length+progress.length,0);
    } finally {w.close();}
  }
});
