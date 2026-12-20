import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {readPackage,score} from '../apps/vocabulary-test/js/listening-format.js';
import {readPaper,displayAnswer,problem} from '../apps/vocabulary-test/js/paper-format.js';
import {questionDirections} from '../apps/vocabulary-test/js/paper-view.js';

const media = {mime:'audio/mpeg',base64:'SUQzBAAA'};
const picture = {mime:'image/png',base64:'iVBORw0KGgo='};
const options = [['A','Anna'],['D','Dan'],['H','Helen'],['J','Janet']];
const data = (...groups)=>({format:'space-test-v1',id:'sample-1',skill:'reading',title:'Trial',durationMinutes:42,
  sections:[{title:'Section 1',passage:'A. The first paragraph.\n\nB. The second.',groups}]});
const group = (type='short',extra={})=>({type,instruction:'Complete the answer.',rows:['Name {{1}}'],keys:['A'],...extra});
const grade = (g, ...answers)=>score(readPaper(data(g)),Object.fromEntries(answers.map((s,i)=>['0-'+i,s])));
const directions = (g,reading=true)=>questionDirections(readPaper(data(g)).tracks[0].groups[0],reading);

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
    const parsed=lesson.tracks[0].groups[0];
    assert.equal(parsed.type,type);
    const {heading,lines,definitions}=questionDirections(parsed,true);
    assert.equal(heading,type==='multi'?'Questions 1–2':'Question 1',type);
    assert.ok(lines.length && lines.every(line=>typeof line==='string' && line.trim()),type);
    if(!['tfng','ynng'].includes(type))assert.deepEqual(definitions,[],type);
    assert.equal(lesson.durationMinutes,g.keys.length*2);
    assert.equal(grade(g,...g.keys).grade,10);
  }
});
test('choice and multiple answers show available codes, requested counts and the original question',()=>{
  const one=directions(group('choice',{options,instruction:'Choose ONE letter.'})).lines.join(' ');
  assert.match(one,/\b(?:one|correct|best) letter\b/i);
  assert.match(one,/\bA, D, H,? or J\b/);
  assert.doesNotMatch(one,/A[–-]J/);
  const consecutive=['A','B','C','D'].map((code,i)=>[code,options[i][1]]);
  const four=directions(group('choice',{options:consecutive})).lines.join(' ');
  assert.match(four,/\bA(?:[–-]|, B, C,? or )D\b/);
  const prompt='Which TWO items can visitors borrow free of charge?';
  const two=group('multi',{options,instruction:prompt,rows:['{{2}} {{3}}'],keys:['D','J']});
  const parsed=readPaper(data(group(),two)).tracks[0].groups[1];
  const {heading,lines}=questionDirections(parsed,false);
  assert.equal(heading,'Questions 2–3');
  assert.equal(lines.join(' ').split(prompt).length,2);
  assert.match(lines.join(' '),/\bTWO letters\b/i);
  const three=group('multi',{options,rows:['{{1}} {{2}} {{3}}'],keys:['D','H','J']});
  assert.match(directions(three).lines.join(' '),/\bTHREE letters\b/i);
});
test('matching instructions respect sparse Roman numerals and the actual reuse policy',()=>{
  const roman=group('headings',{options:[['i','Day'],['iv','Night']],keys:['iv'],reuse:false});
  assert.match(directions(roman).lines.join(' '),/\bi or iv\b/);
  const instruction='Who is responsible for each task?';
  for(const reuse of [true,false]){
    const g=group('matching',{options,instruction,reuse,rows:['{{1}} {{2}}'],keys:['A','J']});
    const text=directions(g,false).lines.join(' ');
    assert.equal(text.split(instruction).length,2);
    assert.match(text,reuse?/more than once/i:/only once/i);
    assert.doesNotMatch(text,reuse?/only once/i:/may use .*more than once/i);
  }
});
test('completion instructions preserve explicit alternatives and avoid inventing limits',()=>{
  const limits={maxWords:1,maxNumbers:1};
  const instruction='Complete the booking form. Write ONE WORD OR A NUMBER in each gap.';
  const explicit=directions(group('form',{...limits,instruction}),false).lines.join(' ');
  assert.equal(explicit.match(/ONE WORD OR A NUMBER/gi)?.length,1);
  assert.doesNotMatch(explicit,/AND\/OR/i);
  const inferred=directions(group('notes',limits),false).lines.join(' ');
  assert.match(inferred,/ONE WORD AND\/OR (?:A|ONE) NUMBER/i);
  const numeric=group('form',{maxWords:0,maxNumbers:1,keys:['9']});
  assert.match(directions(numeric,false).lines.join(' '),/\b(?:ONE|A) NUMBER\b/i);
  assert.doesNotMatch(directions(group('short')).lines.join(' '),/NO MORE THAN|ONE WORD|NUMBER ONLY/i);
  for(const type of ['summary','map','plan','diagram']){
    const coded=directions(group(type,{options,image:picture})).lines.join(' ');
    assert.match(coded,/\bA, D, H,? or J\b/,type);
    assert.doesNotMatch(coded,/ONE WORD|NO MORE THAN/i,type);
  }
});
test('statement directions distinguish information in the text from the writer’s views',()=>{
  for(const [type,labels] of [['tfng',['TRUE','FALSE','NOT GIVEN']],['ynng',['YES','NO','NOT GIVEN']]]){
    const {lines,definitions}=directions(group(type,{keys:[labels[0]]}));
    assert.deepEqual(definitions.map(([label])=>label),labels);
    assert.ok(definitions.every(([,explanation])=>explanation.trim()));
    assert.match(lines.join(' '),type==='tfng'?/information|passage|text/i:/writer|views|claims/i);
  }
});
test('printed question numbers and paper-only directions are removed without repeating choices',()=>{
  const options=[['A','First'],['B','Second'],['C','Third']];
  for(const range of ['A–C','A-C','A, B or C','A, B, or C']){
    const instruction='Question 13\nChoose the correct letter, '+range+', in box 13 on your answer sheet.';
    const d=directions(group('choice',{options,instruction}));
    assert.equal(d.heading,'Question 1');
    assert.deepEqual(d.lines,['Choose the correct letter, '+range+'.']);
  }
  const instruction='Questions 12 and 13\nComplete the notes. Write your answers in boxes 12 and 13 on your answer sheet.';
  const d=directions(group('notes',{instruction,rows:['{{1}} {{2}}'],keys:['day','time'],maxWords:1,maxNumbers:0}));
  assert.equal(d.heading,'Questions 1–2');
  assert.deepEqual(d.lines,['Complete the notes.','Choose ONE WORD ONLY from the passage for each answer.']);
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
test('new direction words do not move saved underlines in the question text',()=>{
  const {window:w}=new JSDOM('<div id="bar"><button></button><button></button><button></button><small></small></div><div id="page"><span data-markable data-source-words="2">Complete the notes below.</span><p data-markable>Opening time</p></div>',{runScripts:'outside-only'});
  try {
    w.eval(script('test-tools'));
    const restore=w.TestTools.underline(w.document.querySelector('#page'),w.document.querySelector('#bar'),()=>{});
    restore([3]);
    assert.equal(w.document.querySelector('.marked').textContent,'time');
    restore([-1,2]);
    assert.deepEqual([...w.document.querySelectorAll('.marked')].map(t=>t.textContent),['notes','Opening']);
  } finally { w.close(); }
});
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
