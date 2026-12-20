import test from 'node:test';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {JSDOM} from 'jsdom';
import {standalone} from '../tools/export-tools.mjs';
import {advance, createRound, parseNames} from '../apps/tools/picker.js';
import {racePace, runnerPosition, setRaceTrap} from '../apps/tools/race.js';
import {revolverReload} from '../apps/tools/revolver.js';

const first = () => 0;
const last = () => 0.999999;
const draw = state => advance(state, {type:'draw'}, last);
const answer = (state, at = 123) => advance(state, {type:'confirm', at}, first);
const roster = n => Array.from({length:n}, (_, i) => 'Student ' + (i + 1));

test('Reload seats the round, clears the loading hand, latches, then turns once', () => {
  const frames=Array.from({length:3001},(_,ms)=>revolverReload(ms));
  const inserted=frames.findIndex(f=>f.brass>0);
  assert.ok(inserted>0);
  assert.deepEqual(frames[inserted],{opening:1,travel:0,spin:0,brass:1});
  const closed=frames.findIndex((f,i)=>i>inserted && f.opening===0);
  const spinning=frames.findIndex(f=>f.spin>0);
  assert.ok(closed>inserted && spinning>closed);
  assert.equal(frames[closed].brass,1);
  for(const [i,f] of frames.entries()){
    if(f.travel<1)assert.equal(f.opening,1,'hand withdrawn before closing');
    if(f.opening>0)assert.equal(f.spin,0,'no turn outside the frame');
    if(i)assert.ok(f.spin>=frames[i-1].spin,'turn moves in one direction');
  }
  assert.deepEqual(frames.at(-1),{opening:0,travel:1,spin:1,brass:0});
});

test('Revolver uses one concealed chamber and reloads without erasing answer history', () => {
  let s=createRound(['An','Bình','Chi'],{mode:'revolver',slots:3},last);
  assert.equal(s.mode,'revolver');
  s=draw(s);
  assert.equal(s.opened,1);
  assert.deepEqual(s.queue,[1,2,0]);
  s=advance(s,{type:'spin'},first);
  assert.equal(s.opened,0);
  assert.equal(s.target,0);
  const hit=draw(s);
  assert.equal(hit.phase,'picked');
  assert.equal(draw(hit),hit);
  const next=answer(hit);
  assert.equal(next.opened,0);
  assert.deepEqual(next.done,[1]);
  assert.equal(next.history[0].mode,'revolver');
});

test('A race preserves the roster, the original lanes and one stable winner after reload', () => {
  let s=createRound(roster(15),{mode:'race',seconds:6,lanes:10},last);
  for(let i=0;i<15;i++){
    const picked=draw(s);
    const count=Math.min(10,15-i);
    assert.equal(picked.heat.length,count);
    assert.deepEqual(picked.heat,s.queue.slice(0,count));
    assert.equal(picked.queue[0],picked.heat.at(-1));
    assert.equal(picked.names.length,15);
    assert.ok(!s.done.includes(picked.queue[0]));
    const restored=JSON.parse(JSON.stringify(picked));
    assert.equal(advance(restored,{type:'shuffle'}),restored);
    restored.ranking=[{index:restored.queue[0],time:5.88}];
    s=answer(restored);
    assert.equal(s.history[0].time,5.88);
    assert.equal(s.ranking,null);
    assert.equal(s.heat,null);
  }
  assert.equal(s.phase,'complete');
  assert.equal(new Set(s.done).size,15);
});

test('A race invitation and a lane win give all students the same chance', () => {
  const names=roster(5), counts=Array(5).fill(0);
  for(let i=0;i<5;i++)for(let j=0;j<4;j++)for(let k=0;k<3;k++)for(let l=0;l<2;l++){
    const choices=[(i+.5)/5,(j+.5)/4,(k+.5)/3,(l+.5)/2,0];
    const s=createRound(names,{mode:'race',lanes:4},()=>choices.shift());
    for(let lane=0;lane<4;lane++){
      const pick=advance(s,{type:'draw'},()=>(lane+.5)/4);
      counts[pick.queue[0]]++;
    }
  }
  assert.deepEqual(counts,[96,96,96,96,96]);
});

// Sample normalized race time directly so the checks do not depend on a canvas or frame rate.
function seeded(seed) {
  return ()=>(seed=seed*16807%2147483647)/2147483647;
}
const pack = (...positions)=>positions.map((p,lane)=>({lane,p,pace:t=>p+(t-.2),trick:null}));

test('Race pace varies by lane and time without reversing or changing the finish',()=>{
  for(const seconds of [6,13,20]){
    const paths=[];
    for(const seed of [7,101,4129,65537]){
      const pace=racePace(seconds,.04,seeded(seed));
      const replay=racePace(seconds,.04,seeded(seed));
      const samples=Array.from({length:1001},(_,i)=>pace(i/1000));
      assert.equal(samples[0],0);
      assert.ok(samples.every((p,i)=>p===replay(i/1000) && (!i || p>=samples[i-1]-1e-12)));
      for(let i=930;i<=1000;i++)assert.ok(Math.abs(samples[i]-(i/1000+.04))<1e-10);
      paths.push(samples.slice(1,800).map((p,i)=>p-samples[i]));
    }
    assert.notDeepEqual(paths[0],paths[1]);
    assert.ok(paths.some(speeds=>Math.max(...speeds)>.001 && Math.min(...speeds)<.001));
  }
});

test('A lasso holds only the leader and a repeated throw cannot catch a different horse',()=>{
  const runners=pack(.18,.22,.21);
  assert.equal(setRaceTrap(runners,'lasso',.2,13,.02,first),true);
  const leader=runners[1], trap=leader.trick;
  assert.equal(trap.kind,'lasso');
  assert.equal(setRaceTrap(runners,'lasso',.2,13,.02,last),false);
  assert.deepEqual(runners.map(r=>r.trick),[null,trap,null]);
  const {start,impact,release,end}=trap;
  assert.ok(start<=impact && impact<release && release<end);
  const speed=(runnerPosition(leader,release)-runnerPosition(leader,impact))/(release-impact);
  assert.ok(speed>=0 && speed<.05);
  assert.equal(runnerPosition(runners[2],release),runners[2].pace(release));
});

test('A fall stops only the target and immediate neighbours within reach in either direction',()=>{
  for(const [positions,lanes] of [
    [[.2,.195,.2,.205,.2],[1,2,3]],
    [[.2,.18,.2,.205,.2],[2,3]],
    [[.2,.18,.2,.22,.2],[2]]
  ]){
    const runners=pack(...positions);
    assert.equal(setRaceTrap(runners,'fall',.2,13,.01,()=>.5),true);
    assert.deepEqual(runners.filter(r=>r.trick).map(r=>r.lane),lanes);
    for(const r of runners.filter(r=>r.trick)){
      const {kind,impact,release}=r.trick;
      assert.equal(kind,'fall');
      assert.ok(release>impact);
      assert.equal(runnerPosition(r,release),runnerPosition(r,impact));
    }
  }
  for(let i=0;i<4;i++){
    const isolated=pack(.14,.18,.22,.26);
    setRaceTrap(isolated,'fall',.2,13,.01,()=>(i+.5)/4);
    assert.deepEqual(isolated.filter(r=>r.trick).map(r=>r.lane),[i]);
  }
});

test('Traps recover without rewinding and leave the scheduled finish intact even late in the race',()=>{
  for(const seconds of [6,13,20])for(const kind of ['fall','lasso'])for(const margin of [0,.063]){
    const pace=racePace(seconds,margin,seeded(8191));
    for(const t of [.2,.86]){
      const runner={lane:0,p:pace(t),pace,trick:null};
      assert.equal(setRaceTrap([runner],kind,t,seconds,.01,first),true);
      Object.freeze(runner.trick);
      Object.freeze(runner);
      let previous=runner.p;
      for(let i=1;i<=1000;i++){
        const p=runnerPosition(runner,t+i*(1-t)/1000);
        assert.ok(p>=previous-1e-12);
        previous=p;
      }
      assert.ok(runnerPosition(runner,1-margin-.001)<1);
      assert.ok(Math.abs(runnerPosition(runner,1-margin)-1)<1e-10);
      assert.ok(Math.abs(runnerPosition(runner,1)-(1+margin))<1e-10);
    }
    const late={lane:0,p:pace(.88),pace,trick:null};
    assert.equal(setRaceTrap([late],kind,.88,seconds,.01,first),false);
    assert.equal(late.trick,null);
  }
});

test('Tools offline export includes the wheel, fonts, artwork and one runnable script', t => {
  const {window} = new JSDOM(standalone());
  t.after(() => window.close());
  const doc = window.document;
  for(const id of ['stage','gunArt','track'])assert.ok(doc.querySelector('canvas#'+id));
  assert.match(doc.querySelector('script').textContent,/data:audio\/wav;base64,/);
  assert.equal(doc.querySelectorAll('script').length, 1);
  assert.equal(doc.querySelectorAll('[src]:not([src^="data:"]), a[href], link[rel=stylesheet]').length, 0);
  assert.match(doc.querySelector('.logo').src, /^data:image\/webp;base64,/);
  const css = doc.querySelector('style').textContent;
  assert.match(css, /data:image\/webp;base64,/);
  assert.match(css, /data:font\/woff2;base64,/);
  assert.doesNotMatch(css, /@import/);
  assert.doesNotThrow(() => new Script(doc.querySelector('script').textContent));
});

test('Tools normalizes Vietnamese whitespace and Unicode, retaining duplicate students', () => {
  const names = parseNames('  Ha\u0300  My,  \r\n An; Hà\tMy\r Nam\n;  ');
  assert.deepEqual(names, ['Hà My', 'An', 'Hà My', 'Nam']);
  const round = createRound(names, {}, last);
  names[0] = 'Changed';
  assert.equal(round.names[0], 'Hà My');
  assert.deepEqual(round.queue, [0, 1, 2, 3]);
  assert.deepEqual([round.slots, round.mode, round.auto, round.noRepeat], [6, 'step', true, true]);
  assert.deepEqual(JSON.parse(JSON.stringify(round)), round);
});

test('Tools handles an empty class, a single student, and completion without phantom entries', () => {
  const empty = createRound(' ,\r\n; ');
  assert.equal(empty.phase, 'complete');
  assert.deepEqual(empty.queue, []);
  assert.equal(draw(empty), empty);
  let state = advance(empty, {type:'roster', names:['Lan']}, last);
  for (let i = 1; i <= 6; i++) {
    state = draw(state);
    assert.equal(state.opened, i);
    assert.equal(state.phase, i === 6 ? 'picked' : 'ready');
    assert.deepEqual(state.queue, [0]);
  }
  const done = answer(state);
  assert.equal(done.phase, 'complete');
  assert.equal(done.history.length, 1);
  assert.equal(answer(done), done);
  assert.equal(draw(done), done);
});

test('Tools freezes a pick, only confirms once, and skips without counting an answer', () => {
  let state = createRound(roster(3), {slots:2}, last);
  state = draw(state);
  assert.deepEqual(state.queue, [1, 2, 0]);
  assert.equal(state.opened, 1);
  state = draw(state);
  assert.equal(state.phase, 'picked');
  assert.deepEqual(state.queue, [1, 2, 0]);
  for (const type of ['draw','select','shuffle','pass','spin','settings']) {
    assert.equal(advance(state, {type, index:0, slots:7}), state);
  }
  const skipped = advance(state, {type:'skip'}, first);
  assert.deepEqual(skipped.queue, [2, 0, 1]);
  assert.deepEqual([skipped.opened, skipped.phase, skipped.history, skipped.done], [0, 'ready', [], []]);
  const confirmed = answer(state);
  assert.deepEqual(confirmed.done, [1]);
  assert.deepEqual(confirmed.queue, [0, 2]);
  assert.deepEqual(confirmed.history, [{index:1, at:123, slots:2, opened:2, mode:'step'}]);
  assert.equal(answer(confirmed), confirmed);
  assert.equal(advance(confirmed, {type:'select', index:1}), confirmed);
});

test('Tools manual steps, selection, passing, shuffling and spinning retain a valid queue', () => {
  let state = createRound(roster(4), {auto:false, slots:12}, last);
  assert.equal(state.slots, 10);
  state = draw(state);
  assert.equal(state.queue[0], 0);
  state = advance(state, {type:'pass'});
  assert.deepEqual(state.queue, [1, 2, 3, 0]);
  state = advance(state, {type:'select', index:3});
  assert.deepEqual(state.queue, [3, 1, 2, 0]);
  state = advance(state, {type:'shuffle'}, first);
  assert.deepEqual(state.queue, [1, 2, 0, 3]);
  assert.deepEqual([state.opened, state.target], [1, 9]);
  state = advance(state, {type:'spin'}, first);
  assert.deepEqual([state.opened, state.target], [0, 0]);
  assert.equal(draw(state).phase, 'picked');
});

test('Tools quick pick draws from the whole queue, respects duplicate names, and resets by round', () => {
  const initial = createRound(['An', 'An', 'Minh'], {mode:'quick'}, last);
  const picked = draw(initial);
  assert.deepEqual(picked.queue, [2, 0, 1]);
  let state = answer(picked, 100);
  state = answer(draw(state), 200);
  state = answer(draw(state), 300);
  assert.equal(state.phase, 'complete');
  assert.deepEqual(state.queue, []);
  assert.deepEqual(state.done, [2, 0, 1]);
  assert.deepEqual(state.history.map(row => row.at), [300, 200, 100]);
  const round = advance(state, {type:'reset'}, last);
  assert.deepEqual(round, {...initial, history:state.history});
  const replacement = advance(round, {type:'roster', names:['New']}, last);
  assert.deepEqual(replacement, createRound(['New'], {mode:'quick'}, last));
});

test('Tools changing repetition policy keeps confirmed indices and recomputes eligibility', () => {
  let state = createRound(roster(3), {slots:1}, last);
  assert.equal(state.slots, 2);
  state = advance(draw(state), {type:'settings', auto:false});
  assert.equal(state.opened, 1);
  state = answer(draw(state));
  assert.deepEqual(state.done, [1]);
  state = advance(state, {type:'settings', noRepeat:false, mode:'quick'}, last);
  assert.deepEqual(state.queue, [0, 1, 2]);
  state = answer(advance(state, {type:'draw'}, () => 0.5));
  assert.deepEqual(state.done, [1]);
  assert.equal(state.history.length, 2);
  state = advance(state, {type:'settings', noRepeat:true}, last);
  assert.deepEqual(state.queue, [0, 2]);
  assert.equal(state.history.length, 2);
  assert.equal(state.auto, false);
});

test('Tools never writes to an input state or its arrays, including after JSON restoration', () => {
  let state = createRound(roster(8), {}, first);
  for (const type of ['shuffle','draw','confirm','pass','select','spin','settings','reset','roster']) {
    state = JSON.parse(JSON.stringify(state));
    for (const array of [state.names, state.queue, state.history, state.done]) Object.freeze(array);
    Object.freeze(state);
    const before = JSON.stringify(state);
    const next = advance(state, {type, index:5, mode:'quick', names:roster(2), at:42}, first);
    assert.notEqual(next, state);
    assert.equal(JSON.stringify(state), before);
    state = next;
  }
});

// Enumerate the equally probable choices at each Fisher–Yates step and at the
// wheel. This catches biased draws without relying on statistical thresholds.
test('Tools gives every student the same chance in rosters shorter and longer than six', () => {
  for (const size of [4, 7]) {
    const names = roster(size);
    const counts = Array(size).fill(0);
    function visit(bound, choices) {
      if (bound > 1) {
        for (let i = 0; i < bound; i++) visit(bound - 1, [...choices, (i + 0.5) / bound]);
        return;
      }
      for (let slot = 0; slot < 6; slot++) {
        const values = [...choices, (slot + 0.5) / 6];
        let state = createRound(names, {}, () => values.shift());
        for (let n = 0; n <= slot; n++) state = draw(state);
        assert.equal(state.phase, 'picked');
        counts[state.queue[0]]++;
      }
    }
    visit(size, []);
    assert.deepEqual(counts, Array(size).fill(size === 4 ? 36 : 4320));
  }
});
