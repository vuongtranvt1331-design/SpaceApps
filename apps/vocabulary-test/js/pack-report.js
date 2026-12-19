// An export and the assignment list always use the same point totals. Activity covers all
// attempts, but only the most recent submission per lesson contributes to the grade.
const number = n => Number(n).toLocaleString('vi-VN',{maximumFractionDigits:2});
export const gradeLabel = grade => grade==null ? '—' : number(grade)+'/10';
const points = (correct,graded) => graded ? Math.round(1000*correct/graded)/100 : null;
const sum = (rows,field) => rows.reduce((n,row)=>n+(row[field]||0),0);
const labels = {pending:'Chưa làm',working:'Đang làm',submitted:'Hoàn thành',timeout:'Tự động nộp',missed:'Quá hạn'};
export function collectPack(pack,history,draft,now=Date.now()) {
  const rows=pack.items.map((item,index)=>{
    const saved=draft(item.key);
    // Attempts created before 44.81 did not store an item key. Their latest saved
    // attempt anchors the import, including its original paper ID and title.
    const anchor=history.find(h=>h.id===saved?.attemptId);
    const attempts=history.filter(h=>h.itemKey ? h.itemKey===item.key :
      h.id===saved?.attemptId || (item.paperId && h.paperId===item.paperId &&
        h.title===item.resultTitle && (anchor || h.started>=pack.created)))
      .sort((a,b)=>b.finished-a.finished||b.started-a.started);
    const last=attempts[0];
    const running=!!saved?.started && !saved.submitted && !attempts.some(h=>h.id===saved.attemptId);
    const closed=item.dueAt!=null && item.dueAt<=now;
    const status=running?'working':last?(last.timeout?'timeout':'submitted'):closed?'missed':'pending';
    const missed=status==='missed';
    const keyed=item.keyed??last?.keyed??item.total;
    const active=running?{
      id:saved.attemptId,started:saved.started,end:Math.min(saved.started+item.minutes*60000,item.dueAt??Infinity),
      filled:Object.values(saved.answers||{}).filter(a=>a.trim()).length,current:(saved.active||0)+1,
      leaves:saved.leaves||0,returns:saved.returns||0,correct:saved.snapshot?.correct??null,
      answers:saved.answers
    }:null;
    const elapsed=sum(attempts,'elapsed')+(active?Math.max(0,Math.floor((Math.min(now,active.end)-active.started)/1000)):0);
    return {index:index+1,item,status,label:labels[status],closed,active,attempts,last,
      grade:missed?0:last?.grade??null,graded:missed?(keyed||item.total):last?.keyed||0,
      correct:last?.correct||0,keyed,elapsed,leaves:sum(attempts,'leaves')+(active?.leaves||0),
      returns:sum(attempts,'returns')+(active?.returns||0)};
  });
  const correct=sum(rows,'correct'),graded=sum(rows,'graded');
  const done=rows.filter(r=>r.last).length, missed=rows.filter(r=>r.status==='missed').length;
  const remaining=rows.filter(r=>!r.last).map(r=>r.index);
  const pct=Math.round(100*done/rows.length);
  const final=rows.every(r=>(r.last || r.closed) && !r.active);
  return {pack,rows,now,correct,graded,done,missed,remaining,pct,final,
    grade:points(correct,graded),elapsed:sum(rows,'elapsed'),leaves:sum(rows,'leaves'),
    returns:sum(rows,'returns'),attemptCount:rows.reduce((n,r)=>n+r.attempts.length,0)};
}

// Keep a compact index of the immutable attempts. Answers stay in their original
// private documents. Include the score at each future cutoff if no more work arrives.
export function cloudPack(book) {
  const {pack,rows}=book;
  const cutoffs=[...new Set(rows.flatMap(r=>[r.item.dueAt,r.active?.end]).filter(t=>t!=null&&t>book.now))].sort((a,b)=>a-b);
  const scoresAtCutoff=cutoffs.map(at=>{
    let correct=0,graded=0,zeros=[];
    for(const row of rows){
      if(row.active && row.active.end<=at && row.active.correct!=null){
        correct+=row.active.correct;
        graded+=row.keyed;
      } else if(row.last){
        correct+=row.correct;graded+=row.graded;
      } else if(!row.active && row.item.dueAt!=null && row.item.dueAt<=at){
        graded+=row.keyed||row.item.total;zeros.push(row.index);
      }
    }
    return {at:new Date(at),correct,graded,grade:points(correct,graded),zeros};
  });
  return {username:pack.owner,title:pack.title,skill:pack.skill,paperId:pack.paperId||'',
    total:rows.length,completed:book.done,percent:book.pct,missed:book.missed,correct:book.correct,
    graded:book.graded,grade:book.grade,final:book.final,attemptCount:book.attemptCount,
    attemptIds:rows.flatMap(row=>row.attempts.map(a=>a.id)),
    elapsedSeconds:book.elapsed,departures:book.leaves,returns:book.returns,scoresAtCutoff,
    lessons:rows.map(r=>({
      number:r.index,title:r.item.title,deadline:r.item.dueAt==null?null:new Date(r.item.dueAt),
      status:r.status,grade:r.grade,correct:r.correct,graded:r.graded,total:r.item.total,
      elapsedSeconds:r.elapsed,departures:r.leaves,returns:r.returns,
      activeAttempt:r.active?.id||null,currentQuestion:r.active?.current??null,
      answered:r.active?.filled??r.last?.filled??0,latestAttempt:r.last?.id||null,
      submittedAt:r.last?new Date(r.last.finished):null,attemptIds:r.attempts.map(a=>a.id)
    }))};
}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const date=t=>t==null?'Không đặt hạn':fmt.format(t);
const time=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
const ratio=r=>r.graded?r.correct+'/'+r.graded:'—';
function details(attempt,questions) {
  return (attempt.details||[]).map((d,i)=>{
    const prompt=(questions[i]?.q||'').replace(/\{\{(\d+)\}\}/g,'[$1]');
    const tag=d.right===true?'Đúng':d.right===false?'Sai':'Chưa chấm';
    return `<tr><td><b>${i+1}.</b> ${esc(prompt)}</td><td>${esc(d.answer||'Bỏ trống')}</td>
      <td>${esc(d.expected||'—')}</td><td class="${d.right===false?'bad':''}">${tag}</td></tr>`;
  }).join('');
}
export function packHTML(book,questions=[]) {
  const {rows,pack}=book;
  const summary=rows.map(r=>`<tr><td><a href="#p${r.index}">${r.index}. ${esc(r.item.title)}</a></td>
    <td class="${r.status==='missed'?'bad':''}">${r.label}</td><td>${ratio(r)}</td>
    <td><b>${gradeLabel(r.grade)}</b></td><td>${r.attempts.length}</td>
    <td>${time(r.elapsed)}</td><td>${r.leaves} / ${r.returns}</td></tr>`).join('');
  const pages=rows.map((r,i)=>{
    const a=r.active;
    const activity=a?`<p>Đang làm câu ${a.current} · Đã trả lời ${a.filled}/${r.item.total} · Bắt đầu ${date(a.started)}</p>
      <p>${Object.entries(a.answers||{}).filter(([,v])=>v.trim()).map(([k,v])=>{
        const [p,j]=k.split('-').map(Number);
        const n=questions[i]?.findIndex(q=>q.part===p&&q.index===j);
        return 'Câu '+(n>=0?n+1:j+1)+' — '+esc(v);
      }).join(' · ')}</p>`:'';
    const attempts=r.attempts.map((h,k)=>`<div class="attempt">
      <h3>Lượt ${r.attempts.length-k}${k===0?' · Dùng để tính điểm':''} &nbsp; ${gradeLabel(h.grade)}</h3>
      <p>${h.timeout?'Tự động nộp':'Đã nộp'} · ${date(h.finished)} · Thời gian ${time(h.elapsed)} · Rời ${h.leaves} lần · Quay lại ${h.returns} lần</p>
      <p>Đúng ${h.correct}/${h.keyed} câu có đáp án · Đã trả lời ${h.filled}/${h.total}</p>
      <div class="scroll"><table class="answers"><thead><tr><th>Câu hỏi</th><th>Đã trả lời</th><th>Đáp án</th><th>Kết quả</th></tr></thead>
        <tbody>${details(h,questions[i]||[])}</tbody></table></div></div>`).join('');
    return `<section id="p${r.index}"><h2>${r.index}. ${esc(r.item.title)}</h2>
      <p>${r.label} · ${r.item.total} câu · ${r.item.minutes} phút · ${r.item.dueAt==null?'':'Hạn nộp ' }${date(r.item.dueAt)}</p>
      ${r.status==='missed'?'<p class="bad">Không làm trước hạn · Tính 0 điểm.</p>':''}
      ${activity}${attempts}</section>`;
  }).join('');
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>${esc(pack.title)} · Kết quả</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f3ec;color:#153630;font:15px/1.55 system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1080px;margin:28px auto;padding:0 15px;overflow-wrap:anywhere}
header,section{background:#fffefa;border:1px solid #d3dfd9;border-radius:18px;margin:16px 0;padding:clamp(14px,3vw,30px)}
header{background:#144e48;color:#fff}header p{color:#def0e9}small{font-weight:700;letter-spacing:.1em}
h1,h2,h3,p{margin:6px 0}h1{font-size:clamp(22px,4vw,32px)}h2{font-size:21px}h3{font-size:17px;margin-top:20px}
p{color:#43625b}a{color:#135f50;font-weight:650;text-underline-offset:3px}
.stats{display:grid;gap:12px;margin:20px 0;grid-template-columns:repeat(auto-fit,minmax(144px,1fr))}
.stats b{display:block;font-size:22px}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;margin:14px 0;font-size:14px;min-width:670px}
td,th{text-align:left;padding:10px;vertical-align:top;border-bottom:1px solid #dfe5e0}th{background:#eaf4ee}tr{break-inside:avoid}
.answers td:first-child{width:44%}.answers td:last-child{width:15%}.bad{color:#a33a23;font-weight:650}
@page{margin:13mm}@media print{main,body{background:white;padding:0;margin:0}header,section{border:0;margin:0;padding:6px}header,header p{color:#153630}
table{min-width:0;font-size:10pt}.scroll{overflow:visible}.stats{grid-template-columns:repeat(4,1fr)}h2,h3{break-after:avoid}a{text-decoration:none}td,th{padding:6px}}
</style></head><body><main><header><small>SPACE-APP &nbsp; / &nbsp; TEST &nbsp; / &nbsp; ${pack.skill==='reading'?'READING':'LISTENING'}</small>
<h1>${esc(pack.title)}</h1><p>Học viên <strong>${esc(pack.owner||'Khách')}</strong> · Xuất lúc ${date(book.now)} (giờ Việt Nam)</p>
<div class="stats"><div>Đã nộp<b>${book.done}/${rows.length} · ${book.pct}%</b></div>
<div>${book.final?'Điểm tổng kết':'Điểm tạm tính'}<b>${gradeLabel(book.grade)}</b></div>
<div>Số câu đúng<b>${ratio(book)}</b></div><div>Tổng thời gian<b>${time(book.elapsed)}</b></div></div>
<p>${book.attemptCount} lượt nộp · Rời bài ${book.leaves} lần · Quay lại ${book.returns} lần</p></header>
<section><h2>${book.remaining.length?'Chưa nộp bài '+book.remaining.join(', '):'Đã nộp đủ các bài'}</h2>
<p>${book.missed?'Có '+book.missed+' bài quá hạn tính 0 điểm. ':''}Bài chưa làm chỉ tính 0 khi hết hạn.</p>
<div class="scroll"><table><thead><tr><th>Bài</th><th>Trạng thái</th><th>Đúng</th><th>Điểm</th><th>Lượt nộp</th><th>Thời gian</th><th>Rời / Vào</th></tr></thead><tbody>${summary}</tbody></table></div>
<p>Điểm tính theo tổng số câu đúng trên số câu được tính điểm, dùng lượt nộp gần nhất của mỗi bài. Thời gian và số lần rời, vào tính tất cả các lượt.</p>
</section>${pages}</main></body></html>`;
}
