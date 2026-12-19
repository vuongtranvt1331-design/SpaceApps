import {readFileSync, statSync, existsSync} from 'node:fs';
const {readPaper,scorePaper,assignments} = await import(existsSync(new URL('./paper-format.mjs',import.meta.url)) ?
  './paper-format.mjs' : '../apps/vocabulary-test/js/paper-format.js');
try {
  const file = process.argv[2];
  if (!file || statSync(file).size > 96*1024*1024) throw Error('Provide one .test.json file up to 96 MiB');
  const data = JSON.parse(readFileSync(file,'utf8'));
  const paper = readPaper(data);
  const answers = {}, missing = [];
  paper.tracks.forEach((track,p)=>track.questions.forEach((q,i)=>{
    if (!q.a) missing.push(q.num);
    answers[p+'-'+i] = q.accepted[0] || '';
  }));
  if (missing.length) throw Error('Missing keys for '+missing.join(', '));
  if (scorePaper(paper,answers).correct !== paper.total) throw Error('Check answer set');
  for(const part of data.sections){
    for(const media of [part.audio,...part.groups.map(group=>group.image)].filter(Boolean)){
      const b=Buffer.from(media.base64,'base64');
      const signatures={'audio/mpeg':()=>b.toString('ascii',0,3)==='ID3'||(b[0]===255&&(b[1]&224)===224),
        'audio/wav':()=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WAVE',
        'audio/mp4':()=>b.toString('ascii',4,8)==='ftyp','audio/ogg':()=>b.toString('ascii',0,4)==='OggS',
        'image/png':()=>b.subarray(0,8).toString('hex')==='89504e470d0a1a0a',
        'image/jpeg':()=>b[0]===255&&b[1]===216&&b[2]===255,
        'image/webp':()=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'};
      if(b.length<16 || !signatures[media.mime]?.()) throw Error('Invalid media in '+part.title);
    }
  }
  for(const lesson of assignments(paper)){
    const keys={};
    let ordinal=0;
    lesson.tracks.forEach((t,p)=>t.questions.forEach((q,i)=>{
      if(q.num!==++ordinal)throw Error('Invalid numbering');
      keys[p+'-'+i]=q.accepted[0];
    }));
    if(scorePaper(lesson,keys).correct!==lesson.total)throw Error('Incomplete lesson: '+lesson.title);
    if(lesson.dueAt!=null && Date.now()>=lesson.dueAt)throw Error('Deadline already passed: '+lesson.title);
  }
  console.log(assignments(paper).length, 'independent assignment(s)');
  console.log('OK', paper.skill, paper.total,'questions, sections',paper.tracks.map(x=>x.questions.length),
    paper.skill==='reading'?('minutes per assignment: '+assignments(paper).map(x=>x.durationMinutes).join(', ')):'timed from audio by Test');
} catch(e) {
  console.error(e.message);
  process.exitCode=1;
}
