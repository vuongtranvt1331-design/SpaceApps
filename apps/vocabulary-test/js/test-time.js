// Measure the embedded bytes before starting the clock. Ignore author-supplied durations.
export function soundBlob(win,track){
  const chunks=[];
  for(let pos=0;pos<track.sound.length;pos+=65536){
    const chunk=win.atob(track.sound.slice(pos,pos+65536));
    chunks.push(Uint8Array.from(chunk,c=>c.charCodeAt(0)));
  }
  return new win.Blob(chunks,{type:track.mime});
}
function measure(win,track) {
  return new Promise((resolve,reject)=>{
    const audio=win.document.createElement('audio');
    const url=win.URL.createObjectURL(soundBlob(win,track));
    let done=false;
    function finish(seconds){
      if(done)return;
      done=true;
      win.clearTimeout(timer);
      audio.onloadedmetadata=audio.ondurationchange=audio.onerror=null;
      audio.removeAttribute('src');
      win.URL.revokeObjectURL(url);
      if(seconds>0 && Number.isFinite(seconds)) resolve(seconds);
      else reject(Error('Không đọc được thời lượng audio của '+track.title+'. Kiểm tra lại tệp âm thanh trước khi làm bài.'));
    }
    const timer=win.setTimeout(()=>finish(0),15000);
    audio.preload='metadata';
    audio.onerror=()=>finish(0);
    audio.onloadedmetadata=audio.ondurationchange=()=>{
      if(Number.isFinite(audio.duration)&&audio.duration>0)finish(audio.duration);
    };
    audio.src=url;
    audio.load();
  });
}
export async function applyTiming(win,lesson,previous,probe=measure){
  // Do not change an attempt already in progress (including ones started before 44.81).
  if(previous?.started && previous.limit>0)lesson.durationMinutes=previous.limit/60;
  else if(lesson.skill==='reading')lesson.durationMinutes=lesson.total*2;
  else {
    let seconds=0;
    for(const track of lesson.tracks)seconds+=await probe(win,track);
    if(!Number.isFinite(seconds)||seconds<=0)throw Error('Thời lượng audio không hợp lệ.');
    lesson.durationMinutes=Math.ceil(seconds/60)+1;
  }
  lesson.timingVersion=1;
  return lesson;
}
