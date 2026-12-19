// Short mono recordings in a single 24 kHz file. Offsets and lengths in ms.
// Sources and edits are listed in assets/credits.md.
const samples={
  cock:[0,305], click:[323,148], pop:[489,351], ratchet:[858,54],
  snap:[930,188], open:[1136,327], gallop:[1481,1360]
};
const source='./assets/western.wav';

async function readSamples(){
  const bytes=source.startsWith('data:')?
    Uint8Array.from(atob(source.split(',')[1]),c=>c.charCodeAt(0)).buffer:
    await fetch(source).then(r=>r.arrayBuffer());
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  return new Offline(1,1,24000).decodeAudioData(bytes);
}
export function createEffects(enabled){
  let context, bus, sounds, stride=0;
  readSamples().then(audio=>{sounds=audio;}).catch(()=>{ /* use synthesized cues */ });
  const muted=()=>!enabled()||document.hidden||window.SpaceEffects?.gain()===0;
  function unlock(){
    if(muted()){
      silence();
      return false;
    }
    try{
      context??=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended')void context.resume().catch(()=>{});
      if(!bus){
        bus=context.createGain();
        bus.connect(window.SpaceEffects?.output(context)||context.destination);
      }
      window.SpaceEffects?.output(context);
      bus.gain.value=window.SpaceEffects ? .82 : .082;
      return true;
    }catch{return false;}
  }
  function silence(){
    if(bus)bus.gain.value=0;
  }
  function sample(key,volume=1,rate=1,delay=0,offset=0,length){
    const [start,duration]=samples[key];
    const source=context.createBufferSource(),gain=context.createGain();
    const time=context.currentTime+delay;
    source.buffer=sounds;
    source.playbackRate.value=rate;
    const span=Math.min(duration-offset,length??duration)/1000;
    gain.gain.setValueAtTime(.001,time);
    gain.gain.linearRampToValueAtTime(volume,time+.002);
    gain.gain.setValueAtTime(volume,time+span/rate*.78);
    gain.gain.linearRampToValueAtTime(0,time+span/rate);
    source.connect(gain);gain.connect(bus);
    source.start(time,(start+offset)/1000,span);
  }
  function tone(hz,delay=0,duration=.1,end=hz,volume=.56){
    const osc=context.createOscillator(),gain=context.createGain();
    const t=context.currentTime+delay;
    osc.type='triangle';osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(volume,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain);gain.connect(bus);osc.start(t);osc.stop(t+duration+.012);
  }
  function bell(notes){
    if(unlock())for(const note of notes)tone(...note);
  }
  function cue(name){
    if(!unlock())return;
    if(name==='gallop'){
      // The hooves come in pairs. Vary the stride instead of looping a long clip.
      stride=(stride+1)%4;
      if(sounds)sample('gallop',.68,1.03,.002,[396,542,678,831][stride],166);
      tone(158+12*stride,0,.083,61,.44);
      tone(235,.076,.067,106,.21);
      return;
    }
    if(name==='lasso'){tone(540,0,.18,1370,.21);tone(1350,.16,.29,290,.18);return;}
    if(name==='fall'){tone(286,0,.28,62,.32);tone(133,.22,.16,45,.42);return;}
    if(name==='finish'){tone(1175,0,.22);tone(1568,.12,.38);return;}
    if(!sounds){
      if(name==='pop'||name==='start')tone(315,0,.22,50,.85);
      else tone(1260,0,.069,235,.68);
      return;
    }
    switch(name){
      case 'open':sample('open',1.12,.84);break;
      case 'insert':sample('snap',1,1.34);break;
      case 'ratchet':sample('ratchet',.89,.95+Math.random()*.12);break;
      case 'snap':sample('snap',1.34,.87);break;
      case 'cock':sample('cock',1.18);break;
      case 'trigger':sample('click',.78,1.34);break;
      case 'click':sample('click',1.26,.79);break;
      case 'start':
      case 'pop':sample('pop',1.27,.9);tone(172,.012,.16,62,.46);break;
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence();});
  window.addEventListener('pagehide',silence);
  return {cue,unlock,bell,silence};
}
