// The offline reviewer and the read-only Family screen use exactly the same
// allow-list. Keep drafts, staff fields, identities and scores out of the envelope.
(function(scope) {
  'use strict';
  const format='space-family-v1', envelope='space-family-sealed-v1';
  const encoder=new TextEncoder(), limit=4*1024*1024;
  function requireValue(ok,label) {
    if(!ok)throw Error(label);
  }
  function object(x){
    requireValue(x && typeof x==='object' && !Array.isArray(x),'Cấu trúc báo cáo không hợp lệ.');
    return x;
  }
  function list(x,cap){
    if(x==null)return [];
    requireValue(Array.isArray(x)&&x.length<=cap,'Danh sách sai định dạng hoặc quá dài.');
    return x;
  }
  function str(x,cap=8000){
    if(x==null)return '';
    requireValue(typeof x==='string' && x.length<=cap,'Có trường không phải văn bản hoặc quá dài.');
    return x.trim();
  }
  function must(x,label,cap=240){
    const t=str(x,cap);
    requireValue(t,'Thiếu '+label+'.');
    return t;
  }
  function pick(x,items,fallback){
    if(x==null||x==='')return fallback;
    requireValue(items.includes(x),'Giá trị lựa chọn không hợp lệ.');
    return x;
  }
  function fields(x,names){
    return Object.fromEntries(names.split(' ').map(k=>[k,str(x[k])]));
  }
  function positive(x,max=10000){
    if(x==null||x==='')return null;
    requireValue(Number.isInteger(x)&&x>0&&x<=max,'Cần số nguyên từ 1 đến '+max+'.');
    return x;
  }
  function count(x){
    return x===0 ? 0 : positive(x);
  }
  function homeworkStatus(value){
    return pick(value,['complete','partial','incomplete','not_submitted','missing','not_assigned','unknown'],'unknown');
  }
  // In older reports 'present' records attendance without a separate time flag.
  // The agreed classroom convention is on time unless a late arrival is noted.
  function arrival(value, comment){
    if(value!=='present')return value;
    const late=/(?:^|[.!?\n;])\s*(?:(?:hôm nay|buổi này)[, ]+)?(?:(?:học viên|học sinh|con|em|bạn)\s+)?(?:đi(?: học)?|vào(?: lớp)?|đến(?: lớp)?|tới(?: lớp)?)\s+(?:muộn|trễ)(?=$|[\s,.!;:])/iu;
    return typeof comment==='string' && late.test(comment.normalize('NFC'))?'late':'on_time';
  }
  function dateOf(x){
    const s=must(x,'ngày',10);
    requireValue(/^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0,10)===s,'Ngày không hợp lệ.');
    return s;
  }
  function assessment(entry){
    const a=object(entry);
    const skill=pick(a.skill,['listening','speaking','reading','writing']);
    requireValue(skill,'Hãy chọn kỹ năng cho đầu điểm.');
    const status=pick(a.status,['graded','pending','missing','practice'],'pending');
    const score=a.score??null, max=a.max??null;
    requireValue(max===null || (Number.isFinite(max)&&max>0&&max<=10000),'Thang điểm không hợp lệ.');
    requireValue(score===null || (Number.isFinite(score)&&score>=0&&max!==null&&score<=max),'Điểm phải nằm trong thang chấm.');
    if(status==='graded')requireValue(score!==null,'Bài đã chấm cần có điểm và thang chấm.');
    if(status==='pending')requireValue(score===null,'Bài chờ chấm chưa thể có điểm.');
    if(status==='missing')requireValue(score===null||score===0,'Bài thiếu chỉ có thể để trống hoặc ghi 0 theo quy định.');
    return {skill,status,score,max,support:pick(a.support,['independent','hint','guided','unknown'],'unknown'),
      ...fields(a,'label group level observation correction followUp evidence')};
  }
  function normalize(input) {
    const src=object(input);
    requireValue(src.format===format,'Cần một báo cáo Family phiên bản 1.');
    const s=object(src.student);
    const student={id:must(s.id,'mã học viên'),name:must(s.name,'tên học viên'),
      ...fields(s,'course level goal'),totalSessions:positive(s.totalSessions),
      priorSessions:count(s.priorSessions),dailyWordGoal:positive(s.dailyWordGoal)};
    const priorNumbers=new Set();
    student.priorRecords=list(s.priorRecords,1000).map(record=>{
      const entry=object(record), number=positive(entry.number);
      const attendance=arrival(pick(entry.attendance,['on_time','present','late','makeup']));
      requireValue(number && attendance && !priorNumbers.has(number),'Cần số buổi riêng và điểm danh cho từng buổi trước bàn giao.');
      priorNumbers.add(number);
      return {number,attendance,homeworkStatus:homeworkStatus(entry.homeworkStatus)};
    });
    requireValue(student.priorRecords.length<=(student.priorSessions??0),'Số buổi trước bàn giao ít hơn số dòng đã xác nhận.');
    const ids=new Set();
    const sessions=list(src.sessions,1000).map((item,index)=>{
      try{
        const row=object(item),id=must(row.id,'mã ca');
        requireValue(!ids.has(id),'Trùng mã ca học.');ids.add(id);
        const attendance=arrival(pick(row.attendance,['present','on_time','late','absent','excused','makeup','cancelled','unknown'],'unknown'),row.comment);
        const taught=row.taught??!['absent','excused','cancelled'].includes(attendance);
        requireValue(typeof taught==='boolean'&&!(taught&&attendance==='cancelled'),'Trạng thái ca học chưa phù hợp.');
        const wordsAssigned=positive(row.wordsAssigned),wordsLearned=count(row.wordsLearned);
        requireValue(wordsLearned===null || (wordsAssigned!==null && wordsLearned<=wordsAssigned),
          'Cần số từ được giao và số đã học hợp lệ để tính tiến độ.');
        return {id,date:dateOf(row.date),number:positive(row.number),focus:positive(row.focus,4),attendance,taught,
          wordsAssigned,wordsLearned,homeworkStatus:homeworkStatus(row.homeworkStatus),
          ...fields(row,'slot unit topic previousHomework vocabulary comment focusNote homework due next'),
          blocks:list(row.blocks,30).map(b=>fields(object(b),'title detail')),
          assessments:list(row.assessments,80).map(assessment)};
      }catch(e){throw Error('Ca thứ '+(index+1)+' · '+e.message);}
    });
    const attended=new Set(sessions.filter(s=>s.taught&&!['excused','absent'].includes(s.attendance)).map(s=>s.id));
    const milestones=list(src.milestones,300).map(entry=>{
      const m=object(entry);
      const sessionIds=[...new Set(list(m.sessionIds,1000).map(id=>must(id,'mã ca minh chứng')))];
      requireValue(sessionIds.every(id=>ids.has(id)),'Mốc tiến bộ tham chiếu đến ca không có trong hồ sơ.');
      const status=pick(m.status,['learning','supported','independent','planned'],'learning');
      if(status==='independent')requireValue(sessionIds.filter(id=>attended.has(id)).length>=2,'Cần hai ca đã học làm minh chứng để xác nhận con đã tự làm được.');
      return {title:must(m.title,'tên mục tiêu'),status,date:m.date?dateOf(m.date):'',detail:str(m.detail),sessionIds};
    });
    return {format,student,sessions,milestones};
  }
  function runtime(){
    requireValue(scope.crypto?.subtle,'Hãy mở Family qua HTTPS, máy cục bộ hoặc tệp ngoại tuyến được hỗ trợ.');
    return scope.crypto;
  }
  function newCode(){
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes=runtime().getRandomValues(new Uint8Array(24));
    return Array.from(bytes,n=>alphabet[n%32]).join('').match(/.{4}/g).join('-');
  }
  function encode(bytes){
    let raw='';
    for(let start=0;start<bytes.length;start+=8192)raw+=String.fromCharCode(...bytes.subarray(start,start+8192));
    return btoa(raw);
  }
  function decode(s){
    requireValue(typeof s==='string'&&s.length<=limit*1.4,'Nội dung báo cáo không hợp lệ.');
    return Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  }
  async function keyFor(code,salt,usage){
    const secret=str(code,300).normalize('NFC');
    requireValue(secret.length>=16,'Mã mở báo cáo phải có ít nhất 16 ký tự.');
    const api=runtime().subtle;
    const material=await api.importKey('raw',encoder.encode(secret),'PBKDF2',false,['deriveKey']);
    return api.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,
      {name:'AES-GCM',length:256},false,[usage]);
  }
  const options=iv=>({name:'AES-GCM',iv,additionalData:encoder.encode(envelope)});
  async function seal(input,code,{compact=false}={}){
    const report=normalize(input);
    requireValue(report.sessions.length,'Hãy thêm ít nhất một ca học.');
    let data=encoder.encode(JSON.stringify(report));
    requireValue(data.length<=limit,'Báo cáo quá lớn. Hãy chia theo khóa học.');
    if(compact && scope.CompressionStream && scope.DecompressionStream){
      const stream=new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressed=new Uint8Array(await new Response(stream).arrayBuffer());
      if(compressed.length<data.length)data=compressed;
    }
    const salt=runtime().getRandomValues(new Uint8Array(16));
    const iv=runtime().getRandomValues(new Uint8Array(12));
    const key=await keyFor(code,salt,'encrypt');
    const sealed=await runtime().subtle.encrypt(options(iv),key,data);
    return {format:envelope,salt:encode(salt),iv:encode(iv),data:encode(new Uint8Array(sealed))};
  }
  async function open(packet,code){
    requireValue(packet?.format===envelope,'Chỉ mở được tệp .family.json đã được giáo viên duyệt.');
    const api=runtime().subtle;
    let clear;
    try{
      const salt=decode(packet.salt),iv=decode(packet.iv),bytes=decode(packet.data);
      if(salt.length!==16||iv.length!==12||bytes.length>limit+16)throw Error();
      clear=await api.decrypt(options(iv),await keyFor(code,salt,'decrypt'),bytes);
    }catch{throw Error('Mã chưa đúng hoặc tệp không còn nguyên vẹn. Vui lòng kiểm tra lại.');}
    let bytes=new Uint8Array(clear);
    if(bytes[0]===31 && bytes[1]===139){
      requireValue(scope.DecompressionStream,'Hãy mở liên kết bằng phiên bản trình duyệt mới hơn.');
      const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
      const parts=[];
      let size=0;
      try{
        while(true){
          const {value,done}=await reader.read();
          if(done)break;
          size+=value.length;
          requireValue(size<=limit,'Báo cáo vượt giới hạn kích thước.');
          parts.push(value);
        }
      }finally{await reader.cancel().catch(()=>{});}
      bytes=new Uint8Array(await new Blob(parts).arrayBuffer());
    }
    return normalize(JSON.parse(new TextDecoder().decode(bytes)));
  }
  // Only the sealed envelope goes in the URL fragment. There is no public roster,
  // student identifier, code, remote lookup or third-party link shortener.
  const linkBase='https://vuongtranvt1331-design.github.io/SpaceApps/apps/family/';
  const linkLimit=64000;
  function toLink(packet){
    requireValue(packet?.format===envelope,'Cần báo cáo đã mã hóa.');
    const salt=decode(packet.salt),iv=decode(packet.iv),body=decode(packet.data);
    requireValue(salt.length===16 && iv.length===12 && body.length>16,'Báo cáo không hợp lệ.');
    const bytes=new Uint8Array(28+body.length);
    bytes.set(salt);bytes.set(iv,16);bytes.set(body,28);
    const token=encode(bytes).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    requireValue(token.length<=linkLimit,'Liên kết quá dài. Hãy dùng tệp .family.json.');
    return linkBase+'#f1='+token;
  }
  function fromHash(hash){
    const msg='Liên kết bị thiếu hoặc sai. Hãy sao chép toàn bộ liên kết hoặc dùng tệp .family.json.';
    requireValue(typeof hash==='string' && hash.length<=linkLimit+4 && /^#f1=[A-Za-z0-9_-]{60,}$/.test(hash),msg);
    const token=hash.slice(4);
    requireValue(token.length%4!==1,msg);
    const bytes=decode(token.replaceAll('-','+').replaceAll('_','/'));
    const packet={format:envelope,salt:encode(bytes.slice(0,16)),iv:encode(bytes.slice(16,28)),data:encode(bytes.slice(28))};
    requireValue(toLink(packet)===linkBase+hash,msg);
    return packet;
  }
  scope.FamilyPacket=Object.freeze({normalize,newCode,seal,open,toLink,fromHash});
})(globalThis);
