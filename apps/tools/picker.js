// A roster index identifies a student, even when two display names match.
// queue[0] is the current student and stays there until a pick is confirmed or skipped.
// opened counts revealed slots, including a hit. target is secret and zero-based.
// State contains only JSON data. The caller supplies the clock via confirm.at and can
// inject a random function returning numbers in [0, 1) for deterministic replays.
const clean = name => name.normalize('NFC').trim().replace(/\s+/gu, ' ');

export function parseNames(text) {
  return typeof text === 'string' ? text.split(/[\r\n,;]+/u).map(clean).filter(Boolean) : [];
}

function settings(options, previous = {mode:'step', slots:6, auto:true, noRepeat:true}) {
  const slots = Number(options.slots);
  return {
    mode:['revolver','race','step','quick'].includes(options.mode)?options.mode:previous.mode,
    lanes:Number.isInteger(options.lanes)?Math.max(4,Math.min(10,options.lanes)):previous.lanes??10,
    seconds:[6,13,20].includes(options.seconds)?options.seconds:previous.seconds??13,
    tricks:typeof options.tricks==='boolean'?options.tricks:previous.tricks??true,
    slots: Number.isInteger(slots) ? Math.min(10, Math.max(2, slots)) : previous.slots,
    auto: typeof options.auto === 'boolean' ? options.auto : previous.auto,
    noRepeat: typeof options.noRepeat === 'boolean' ? options.noRepeat : previous.noRepeat
  };
}

function shuffled(indices, random) {
  const queue = [...indices];
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

function startTurn(state, queue, random) {
  return {
    ...state, queue, opened:0, heat:null, ranking:null,
    target:queue.length ? Math.floor(random() * state.slots) : 0,
    phase:queue.length ? 'ready' : 'complete'
  };
}

export function createRound(names, options = {}, random = Math.random) {
  const roster = Array.isArray(names)
    ? names.filter(name => typeof name === 'string').map(clean).filter(Boolean)
    : parseNames(names);
  const state = {names:roster, done:[], history:[], ...settings(options)};
  // A uniform permutation makes each position equally likely for every student,
  // even when the roster is longer than the wheel or wraps more than once.
  return startTurn(state, shuffled(roster.keys(), random), random);
}

const pass = queue => [...queue.slice(1), queue[0]];
const lead = (queue, i) => [queue[i], ...queue.slice(0, i), ...queue.slice(i + 1)];

function configure(state, action, random) {
  const next = {...state, ...settings(action, state)};
  if (next.noRepeat !== state.noRepeat) {
    const done = new Set(state.done);
    const eligible = [...state.names.keys()].filter(i => !next.noRepeat || !done.has(i));
    return startTurn(next, shuffled(eligible, random), random);
  }
  if (next.mode==='race' && state.mode!=='race')return startTurn(next,shuffled(state.queue,random),random);
  if (next.slots !== state.slots || next.mode !== state.mode) {
    return startTurn(next, state.queue, random);
  }
  return next;
}

function confirm(state, at, random) {
  const {queue, done, history, mode, slots, opened} = state;
  const index = queue[0];
  const record = {index, at:Number.isFinite(at) ? at : 0, mode, slots, opened};
  if(mode==='race' && state.ranking?.length)record.time=state.ranking[0].time;
  const next = {...state, done:done.includes(index) ? done : [...done, index], history:[record, ...history]};
  const eligible = state.noRepeat ? queue.slice(1) : queue;
  return startTurn(next, shuffled(eligible, random), random);
}

// reset starts another round with this roster and preserves the call log.
// roster replaces all names, invalidating the previous indices and their log.
export function advance(state, action, random = Math.random) {
  const {type} = action;
  const {phase, queue} = state;
  if (type === 'roster') return createRound(action.names, state, random);
  if (type === 'reset') {
    return startTurn({...state, done:[]}, shuffled(state.names.keys(), random), random);
  }
  if (phase === 'picked') {
    if (type === 'confirm') return confirm(state, action.at, random);
    if (type === 'skip') return startTurn(state, pass(queue), random);
    return state;
  }
  if (phase !== 'ready') return state;
  switch (type) {
    case 'draw': {
      if (state.mode==='race') {
        // A shuffled queue gives each pupil k/n chance to enter and 1/k to win.
        // Preserve lane IDs when moving the winner to the head for confirmation.
        const heat=queue.slice(0,state.lanes);
        const i=Math.floor(random()*heat.length);
        return {...state,heat,queue:lead(queue,i),phase:'picked'};
      }
      if (state.mode === 'quick') {
        const i = Math.floor(random() * queue.length);
        return {...state, queue:lead(queue, i), opened:1, phase:'picked'};
      }
      const hit = state.opened === state.target;
      return {
        ...state, opened:state.opened + 1, phase:hit ? 'picked' : 'ready',
        queue:hit || !state.auto ? queue : pass(queue)
      };
    }
    case 'pass': return {...state, queue:pass(queue)};
    case 'select': {
      const i = queue.indexOf(action.index);
      return i < 0 ? state : {...state, queue:lead(queue, i)};
    }
    case 'shuffle': return {...state, queue:shuffled(queue, random)};
    case 'spin': return startTurn(state, queue, random);
    case 'settings': return configure(state, action, random);
    default: return state;
  }
}
