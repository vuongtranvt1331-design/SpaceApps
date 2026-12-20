// Shared by the player and the offline AI package checker. Only data, never executable HTML.
export const FORMAT = 'space-test-v1';
const types = {
  choice:'Multiple choice', multi:'Multiple answers', matching:'Matching',
  map:'Map labelling', plan:'Plan labelling', diagram:'Diagram labelling',
  form:'Form completion', notes:'Note completion', table:'Table completion',
  flow:'Flow-chart completion', sentence:'Sentence completion', short:'Short answers',
  tfng:'True / False / Not Given', ynng:'Yes / No / Not Given',
  information:'Matching information', headings:'Matching headings', features:'Matching features',
  endings:'Matching sentence endings', summary:'Summary completion'
};
const must = (ok,message) => { if (!ok) throw Error(message); };
function text(s,max=4000) {
  must(typeof s==='string' && s.trim() && s.length<=max,'Nội dung trống hoặc quá dài.');
  return s.trim();
}
function list(a,max=200) {
  must(Array.isArray(a) && a.length && a.length<=max,'Danh sách trống hoặc không hợp lệ.');
  return a;
}
const norm = value => value.normalize('NFKC').trim().replace(/[‘’]/gu,"'").replace(/[\u2010-\u2013]/gu,'-').replace(/\s+/gu,' ').toLowerCase();
const aliases = {true:'T',false:'F',yes:'Y',no:'N','not given':'NG','notgiven':'NG','n.g.':'NG'};
export function displayAnswer(group, value) {
  if (!group.codes.length) return value;
  const word=norm(value);
  if (group.type==='headings') return word;
  if (['tfng','ynng'].includes(group.type) && Object.hasOwn(aliases,word)) return aliases[word];
  return word.toUpperCase();
}
export function problem(group, raw) {
  const value=displayAnswer(group,raw);
  if (!value.trim()) return '';
  if (group.codes.length) return group.codes.includes(value) ? '' : 'Dùng ' + group.codes.join(', ');
  const parts=norm(raw).split(' ');
  const numbers=parts.filter(t=>/^[£$€+-]?\d[\d.,:/-]*%?$/u.test(t)).length;
  const words=parts.length-numbers;
  if (group.maxWords!==undefined && words>group.maxWords) return 'Tối đa '+group.maxWords+' từ';
  if (group.maxNumbers!==undefined && numbers>group.maxNumbers) return 'Tối đa '+group.maxNumbers+' số';
  return '';
}
function media(value,kind) {
  const ok=kind==='audio'?['audio/mpeg','audio/wav','audio/mp4','audio/ogg']:['image/png','image/jpeg','image/webp'];
  must(ok.includes(value?.mime) && typeof value.base64==='string' && value.base64.length>3 &&
    value.base64.length%4===0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value.base64),
    'Cần nhúng '+kind+' hợp lệ trong tệp, không dùng URL hoặc đường dẫn.');
  return {mime:value.mime,base64:value.base64};
}
function readGroup(g,offset) {
  must(g && Object.hasOwn(types,g.type),'Dạng câu hỏi không hợp lệ.');
  const type=g.type, title=types[type], instruction=text(g.instruction,1000);
  const options=(g.options===undefined?[]:list(g.options,60)).map(pair=>{
    must(Array.isArray(pair)&&pair.length===2,'Mỗi lựa chọn cần có mã và nội dung.');
    const code=text(pair[0],10);
    must(type==='headings'?/^[ivxlcdm]+$/.test(code):/^[A-Z0-9]+$/.test(code),'Mã lựa chọn không hợp lệ: '+code);
    return [code,text(pair[1])];
  });
  let codes=options.map(p=>p[0]);
  must(new Set(codes).size===codes.length,'Mã phương án bị trùng.');
  if (['tfng','ynng'].includes(type)) {
    must(!codes.length,'Không đặt options cho câu nhận định.');
    codes=type==='tfng'?['T','F','NG']:['Y','N','NG'];
  }
  if (['matching','multi','choice','information','features','headings','endings'].includes(type))
    must(codes.length>=2,'Thiếu danh sách lựa chọn.');
  const {maxWords,maxNumbers}=g;
  for (const limit of [maxWords,maxNumbers]) if (limit!==undefined)
    must(Number.isInteger(limit)&&limit>=0&&limit<=100,'Giới hạn từ hoặc số không hợp lệ.');
  const unordered=type==='multi'||g.unordered===true;
  const group={type,title,instruction,codes,options,maxWords,maxNumbers,unordered,reuse:g.reuse!==false};
  // The permissive default for old files is not an instruction from the setter.
  if(g.reuse===true) group.explicitReuse=true;
  if (g.image) group.image=media(g.image,'image');
  if (['map','plan','diagram'].includes(type)) must(group.image,'Thiếu ảnh bản đồ hoặc sơ đồ.');
  const table=type==='table';
  const rows=list(g.rows).map(row=>table?list(row,12).map(c=>text(c)): [text(row)]);
  if (table) must(rows.length>=2 && rows.every(r=>r.length===rows[0].length),'Các hàng trong bảng cần cùng số cột.');
  const markers=rows.flat().flatMap(s=>[...s.matchAll(/\{\{(\d+)\}\}/g)].map(m=>+m[1]));
  must(!rows.flat().some(s=>/[{}]/.test(s.replace(/\{\{[1-9]\d*\}\}/g,''))),'Sai ký hiệu ô trả lời.');
  const keys=list(g.keys);
  must(markers.length===keys.length && markers.every((n,i)=>n===offset+i+1),
    'Mỗi số câu phải xuất hiện đúng một lần, liên tiếp từ '+(offset+1)+', và có một đáp án tương ứng.');
  if (type==='choice') must(keys.length===1,'Mỗi nhóm choice cần đúng một ô. Dùng multi nếu chọn nhiều.');
  if (unordered) must(keys.length>=2,'Nhóm không phân thứ tự cần ít nhất hai ô.');
  if (g.explanations!==undefined) must(Array.isArray(g.explanations)&&g.explanations.length===keys.length,'Số giải thích không khớp.');
  const questions=keys.map((key,i)=>{
    const num=offset+i+1;
    const accepted=(key===null?[]:Array.isArray(key)?list(key,32):[key]).map(item=>{
      const value=displayAnswer(group,text(item,240));
      must(!problem(group,value),'Đáp án câu '+num+' không phù hợp với lựa chọn hoặc giới hạn.');
      return value;
    });
    if (unordered) must(accepted.length,'Cần đủ đáp án cho nhóm không phân thứ tự.');
    const q=rows.find(row=>row.some(s=>s.includes('{{'+num+'}}'))).join(' · ');
    return {num,q,o:[],accepted,a:accepted.join(' / '),type,explanation:g.explanations?.[i]?text(g.explanations[i],1500):''};
  });
  if (unordered || (!group.reuse && codes.length)) {
    const first=questions.map(q=>norm(q.accepted[0]||'')).filter(Boolean);
    must(new Set(first).size===first.length,'Đáp án bị lặp trong nhóm không cho phép dùng lại.');
  }
  return {...group,rows,questions};
}
// Instants always carry a zone. Reject dates that JS would roll into the next month.
export function parseDeadline(raw) {
  if (raw===undefined) return null;
  const m=typeof raw==='string' && /^(\d{4})-(\d\d)-(\d\d)T([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.exec(raw);
  const ms=m && Date.parse(raw);
  must(m && Number.isFinite(ms) && +m[1]>=1970 && +m[2]>=1 && +m[2]<=12 &&
    +m[3]>=1 && +m[3]<=new Date(Date.UTC(+m[1],+m[2],0)).getUTCDate(),
    'Hạn nộp không hợp lệ. Cần ngày, giờ và múi giờ, ví dụ 2027-03-21T21:00:00+07:00.');
  return ms;
}
function shiftNumbers(group,offset) {
  if (!offset) return group;
  const shift=s=>s.replace(/\{\{(\d+)\}\}/g,(_,n)=>'{{'+(+n+offset)+'}}');
  return {...group, rows:group.rows.map(row=>row.map(shift)),
    questions:group.questions.map(q=>({...q,num:q.num+offset,q:shift(q.q)}))};
}
// Give each item its own coordinates, grading denominator, draft and stable result ID.
export function assignments(paper) {
  if (!paper.independent) return [paper];
  let count=0;
  return paper.tracks.map((track,i)=>{
    const groups=track.groups.map(g=>shiftNumbers(g,-count));
    const questions=groups.flatMap(g=>g.questions);
    count+=questions.length;
    return {...paper, independent:false, id:paper.id.slice(0,95)+'-p'+(i+1), partNumber:i+1,
      title:paper.title+' · Bài '+(i+1)+' · '+track.title,
      durationMinutes:track.durationMinutes, dueAt:track.dueAt,
      tracks:[{...track,groups,questions}],total:questions.length,keyed:questions.filter(q=>q.a).length};
  });
}
export function readPaper(data) {
  must(data?.format===FORMAT,'Sai định dạng đề.');
  const {skill,durationMinutes=30}=data;
  must(['reading','listening'].includes(skill),'Chọn reading hoặc listening.');
  must(Number.isInteger(durationMinutes)&&durationMinutes>=1&&durationMinutes<=180,'Thời lượng đề từ 1 đến 180 phút.');
  const title=text(data.title,250), id=text(data.id,100);
  const dueAt=parseDeadline(data.deadline);
  must(data.mode===undefined || ['combined','independent'].includes(data.mode),'mode phải là independent hoặc combined.');
  const independent=data.mode==='independent' || (data.mode===undefined && skill==='reading' && data.sections?.length>1);
  let total=0,keyed=0;
  const tracks=list(data.sections,30).map((part,i)=>{
    try {
      const name=text(part.title,240),reading=skill==='reading';
      const passage=reading?text(part.passage,90000):'';
      const audio=reading?null:media(part.audio,'audio');
      const minutes=part.durationMinutes===undefined?durationMinutes:part.durationMinutes;
      must(Number.isInteger(minutes)&&minutes>=1&&minutes<=180,'Thời lượng mỗi bài từ 1 đến 180 phút.');
      const localDue=parseDeadline(part.deadline);
      must(independent || (part.durationMinutes===undefined && localDue===null),'Đặt mode là independent để đặt thời hạn từng bài.');
      const end=localDue===null?dueAt:Math.min(dueAt??Infinity,localDue);
      const start=total;
      const blocks=list(part.groups,100);
      // Accept both source page numbering across a book and a new 1 for every independent passage.
      const base=independent && start && JSON.stringify(blocks[0]?.rows??'').match(/\{\{(\d+)\}\}/)?.[1]==='1'?start:0;
      const groups=blocks.map(g=>{
        const group=shiftNumbers(readGroup(g,total-base),base);
        total+=group.questions.length;
        must(total-start<=200 && (independent || total<=200),'Tối đa 200 câu mỗi đề.');
        keyed+=group.questions.filter(q=>q.a).length;
        return group;
      });
      return {title:name,name,passage,groups,dueAt:end,durationMinutes:reading?2*(total-start):minutes,questions:groups.flatMap(g=>g.questions),parts:[],
        mime:audio?.mime,sound:audio?.base64};
    } catch (e) { throw Error('Phần '+(i+1)+' · Câu '+(total+1)+' · '+e.message); }
  });
  return {format:FORMAT,id,title,skill,durationMinutes:skill==='reading'?total*2:durationMinutes,tracks,total,keyed,dueAt,independent,mode:data.mode};
}

// Match each accepted answer at most once. Alternative spellings may overlap.
export function scorePaper(lesson,answers) {
  let filled=0, correct=0;
  const rows=lesson.tracks.map((track,p)=>{
    let index=0;
    return track.groups.flatMap(group=>{
      const taken=new Map(),seen=new Set();
      const block=group.questions.map(q=>{
        const response=displayAnswer(group,(answers[p+'-'+index++]||'').trim());
        if (response) filled++;
        const duplicate=response && (group.unordered || (group.codes.length && !group.reuse)) && seen.has(norm(response));
        seen.add(norm(response));
        const warning=problem(group,response) || (duplicate?(group.codes.length?'Không lặp mã':'Không lặp câu trả lời'):'');
        return {response,warning,right:q.a?false:null,expected:q.a,explanation:q.explanation};
      });
      function match(i,visited){
        const row=block[i];
        if (!row.response||row.warning) return false;
        return group.questions.some((q,k)=>{
          if ((!group.unordered && i!==k)||visited.has(k)||!q.accepted.some(a=>norm(a)===norm(row.response))) return false;
          visited.add(k);
          if (taken.has(k) && !match(taken.get(k),visited)) return false;
          taken.set(k,i);
          return true;
        });
      }
      block.forEach((_,i)=>match(i,new Set()));
      const free=group.questions.filter((q,k)=>!taken.has(k));
      for (const [key,i] of taken) {
        block[i].right=true;
        block[i].expected=group.questions[key].a;
        block[i].explanation=group.questions[key].explanation;
        correct++;
      }
      if (group.unordered) for (const row of block) if (!row.right) {
        const q=free.shift(); row.expected=q.a; row.explanation=q.explanation;
      }
      return block;
    });
  });
  return {rows,filled,correct,grade:lesson.keyed?Math.round(correct*100/lesson.keyed)/10:null};
}
