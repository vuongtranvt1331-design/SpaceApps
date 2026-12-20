import test from 'node:test';
import assert from 'node:assert/strict';
import '../apps/family/packet.js';

const {normalize, newCode, seal, open} = globalThis.FamilyPacket;

// All fixtures are synthetic. The marker must disappear at every nesting level.
const internal = 'STAFF-ONLY-FIXTURE';
function draft() {
  return {
    format:'space-family-v1',
    student:{id:'demo-17', name:'  Học viên mẫu  ', course:'Tiếng Anh', level:'A2',
      totalSessions:18, profileNotes:internal, historyUrl:internal},
    sessions:[
      {id:'am', date:'2026-11-19', number:4, slot:'09:00', taught:true, attendance:'on_time',
        focus:3, focusNote:'Tự hoàn thành phần nghe.', previousHomework:'Thiếu', homework:'Nghe lại đoạn 2',
        blocks:[{title:'Nghe', detail:'Ghi giá vé', staffNotes:internal}],
        assessments:[
          {skill:'listening', label:'Giá vé', status:'graded', score:0, max:3,
            support:'independent', observation:'Nhầm hai số.', sourceUrl:internal},
          {skill:'listening', label:'Giờ tàu', status:'graded', score:4, max:5, support:'hint'},
          {skill:'writing', status:'pending', score:null, max:4},
          {skill:'reading', status:'missing', score:0, max:10}
        ], internalSource:internal, internalNotes:internal},
      {id:'pm', date:'2026-11-19', slot:'16:00', attendance:'present', previousHomework:'Chưa nộp'},
      {id:'off', date:'2026-11-21', attendance:'cancelled', taught:false}
    ],
    milestones:[{title:'Nhận biết giờ tàu', status:'supported', sessionIds:['am'], notes:internal}],
    otherStudents:[internal], staff:internal
  };
}

test('Family keeps distinct lesson slots, multiple marks and pending or missing work', () => {
  const source = draft(), before = structuredClone(source);
  const report = normalize(source);
  assert.deepEqual(source, before);
  assert.deepEqual(normalize(report), report);
  assert.equal(report.student.name, 'Học viên mẫu');
  assert.doesNotMatch(JSON.stringify(report), /STAFF-ONLY-FIXTURE/);
  const [am,pm,off] = report.sessions;
  assert.equal(am.date, pm.date);
  assert.deepEqual(report.sessions.map(s=>[s.slot,s.attendance,s.taught]), [
    ['09:00','on_time',true], ['16:00','present',true], ['','cancelled',false]
  ]);
  assert.equal(am.previousHomework,'Thiếu');
  assert.equal(pm.previousHomework,'Chưa nộp');
  assert.equal(pm.focus,null);
  assert.equal(pm.number,null);
  assert.deepEqual(off.assessments,[]);
  assert.deepEqual(am.blocks,[{title:'Nghe',detail:'Ghi giá vé'}]);
  assert.deepEqual(am.assessments.map(a=>[a.skill,a.status,a.score,a.max]),[
    ['listening','graded',0,3], ['listening','graded',4,5],
    ['writing','pending',null,4], ['reading','missing',0,10]
  ]);
});

test('Family rejects malformed learner and lesson fields without implicit type coercion', () => {
  const src = draft();
  for (const bad of [null, [], {...src,format:'other'}, {...src,sessions:{}},
    {...src,student:{...src.student,name:'  '}}, {...src,student:{...src.student,totalSessions:'18'}}])
    assert.throws(()=>normalize(bad));
  for (const patch of [{date:'2026-02-29'}, {slot:12}, {id:'pm'}, {taught:'true'},
    {attendance:'cancelled',taught:true}, {attendance:'other'}, {focus:5}, {number:0},
    {blocks:[{title:{}}]}, {assessments:'0/3'}]) {
    const copy=draft();
    Object.assign(copy.sessions[0],patch);
    assert.throws(()=>normalize(copy),Error,JSON.stringify(patch));
  }
});

test('Family validates score scales, status and support for every assessment', () => {
  for (const patch of [{skill:'other'}, {support:'other'}, {status:'other'}, {score:null},
    {score:-1}, {score:4}, {score:'0'}, {score:NaN}, {max:0}, {max:Infinity},
    {status:'pending',score:0}, {status:'missing',score:2}]) {
    const src=draft();
    Object.assign(src.sessions[0].assessments[0],patch);
    assert.throws(()=>normalize(src),Error,JSON.stringify(patch));
  }
});

test('Family independent milestones need two distinct taught sessions the learner attended', () => {
  const src=draft(), milestone=src.milestones[0];
  milestone.status='independent';
  for (const ids of [['am'],['am','am'],['am','off'],['am','pm','unknown']]) {
    milestone.sessionIds=ids;
    assert.throws(()=>normalize(src));
  }
  milestone.sessionIds=['am','pm','am'];
  assert.deepEqual(normalize(src).milestones[0].sessionIds,['am','pm']);
  for(const attendance of ['absent','excused']) {
    Object.assign(src.sessions[1],{attendance,taught:true});
    assert.throws(()=>normalize(src));
  }
});

test('Family only accepts the sealed packet in the reader and requires a report before issuing', async () => {
  const src=draft(), code=newCode();
  await assert.rejects(open(src,code));
  await assert.rejects(open(normalize(src),code));
  await assert.rejects(seal(src,'too short'));
  await assert.rejects(seal({...src,sessions:[],milestones:[]},code));
});

test('Family JSON round trip restores just the approved fields and rejects a wrong code or changed bytes', async () => {
  const src=draft(), code=newCode();
  assert.ok(code.length>=16);
  const json=JSON.stringify(await seal(src,code));
  const packet=JSON.parse(json);
  assert.equal(packet.format,'space-family-sealed-v1');
  assert.deepEqual(Object.keys(packet).sort(),['data','format','iv','salt']);
  for(const value of [src.student.id, src.student.name.trim(), internal, code])assert.ok(!json.includes(value));
  assert.deepEqual(await open(packet,code),normalize(src));
  await assert.rejects(open(packet,code+'X'));
  const bytes=Buffer.from(packet.data,'base64');
  bytes[0]^=1;
  await assert.rejects(open({...packet,data:bytes.toString('base64')},code));
});
