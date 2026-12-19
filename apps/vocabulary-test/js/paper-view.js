import { displayAnswer,problem } from './paper-format.js';

const node=(tag,cls,value)=>{
  const n=document.createElement(tag);if(cls)n.className=cls;
  if(value!==undefined)n.textContent=value;
  return n;
};
function markable(value) {
  const n=node('span','',value); n.dataset.markable=''; return n;
}
export function renderPaper({sheet,track,reading,part,state,result,offset,activate,update,jump,tick}) {
  const right=node('div','paper-questions');
  if (reading) {
    const passage=node('article','paper-text panel');
    passage.tabIndex=0;
    passage.setAttribute('aria-label','Bài đọc');
    passage.append(node('h2','',track.title));
    for(const line of track.passage.split(/\n\s*\n/g)){
      const p=node('p'); p.append(markable(line)); passage.append(p);
    }
    sheet.append(passage);
  }
  sheet.append(right);
  function gap(group,num) {
    const i=num-offset-1,id=part+'-'+i;
    const holder=node('span','hw-question answer-slot');
    holder.dataset.order=num-1;
    const flag=node('button','slot-number',num);
    flag.type='button';flag.tabIndex=-1;
    flag.title='Đánh dấu câu '+num;
    flag.setAttribute('aria-label',flag.title);
    flag.setAttribute('aria-pressed',String(!!state.flags[id]));
    flag.disabled=!!result;
    flag.onclick=()=>{
      if (!result && tick()) {
        state.flags[id]=!state.flags[id];
        flag.setAttribute('aria-pressed',String(!!state.flags[id]));
        activate(num-1); update();
      }
    };
    const input=node('input',group.codes.length?'code-entry':'word-entry');
    input.type='text'; input.spellcheck=false; input.autocomplete='off';input.autocapitalize='none';
    input.setAttribute('aria-label','Câu '+num);input.maxLength=240;
    input.readOnly=!!result;
    input.value=state.answers[id]||'';
    input.onfocus=()=>activate(num-1);
    const error=node('span','entry-error');
    error.id='err-'+num;input.setAttribute('aria-describedby',error.id);
    function validate(){
      const value=displayAnswer(group,input.value);
      if (group.codes.length) input.value=value;
      const repeated=value && group.codes.length && (!group.reuse||group.unordered) &&
        group.questions.some(q=>q.num<num && displayAnswer(group,state.answers[part+'-'+(q.num-1-offset)]||'')===value);
      error.textContent=problem(group,value)||(repeated?'Không lặp mã':'');
      input.setAttribute('aria-invalid',String(!!error.textContent));
      return value;
    }
    input.oninput=e=>{
      if (result || !tick()) return;
      // Keep partial T/F/NG and Roman numerals editable until the student leaves the box.
      if (!e.isComposing && group.codes.length && !['tfng','ynng'].includes(group.type)) input.value=displayAnswer(group,input.value);
      state.answers[id]=input.value;
      error.textContent='';input.removeAttribute('aria-invalid');update();
    };
    input.onblur=()=>{
      if(result||!input.isConnected||!tick()) return;
      state.answers[id]=validate(); update();
    };
    input.onkeydown=e=>{
      if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key!=='Enter'&&e.key!=='Tab')return;
      const target=num-1+(e.shiftKey?-1:1);
      if(target<0||target>=Number(document.getElementById('hwProgress').max))return;
      e.preventDefault();jump(target);
    };
    holder.append(flag,input,error);
    if (result) {
      const row=result.rows[part][i];
      holder.classList.add(row.right===null?'pending':row.right?'correct':'wrong');
    }
    return holder;
  }
  function fill(parent,value,group) {
    const pieces=value.split(/\{\{(\d+)\}\}/);
    pieces.forEach((s,i)=>{if (s) parent.append(i%2?gap(group,+s):markable(s));});
  }
  for (const group of track.groups) {
    const card=node('section','paper-group panel type-'+group.type);
    const start=group.questions[0].num,end=group.questions.at(-1).num;
    const heading=node('div','group-heading');
    heading.append(node('strong','',start===end?'Câu '+start:'Câu '+start+'–'+end),node('span','',group.title));
    const instructions=node('p','group-instruction');instructions.append(markable(group.instruction));
    card.append(heading,instructions);
    if(group.image){
      const box=node('details','paper-image'); box.open=true;
      const img=node('img'); img.alt='Hình minh họa câu '+start+'–'+end;
      img.src='data:'+group.image.mime+';base64,'+group.image.base64;
      const zoom=node('button','','Phóng to'); zoom.type='button';
      zoom.onclick=()=>{
        const dialog=document.getElementById('figureViewer');
        const holder=document.getElementById('figureBody');
        holder.replaceChildren(img.cloneNode());
        dialog.onclose=()=>holder.replaceChildren();
        dialog.showModal();
      };
      box.append(node('summary','','Hình minh họa'),img,zoom);card.append(box);
    }
    if(group.options.length){
      const options=node('div','paper-options');
      for (const [key,label] of group.options){
        const item=node('div');
        item.append(node('b','',key),markable(label));options.append(item);
      }
      card.append(options);
    }
    if (group.codes.length) {
      const hint=['tfng','ynng'].includes(group.type)?'Nhập '+group.codes.join(' / '):
        'Nhập mã'+(group.type==='multi'?' · Mỗi ô một mã':group.reuse?'':' · Mỗi mã dùng một lần');
      card.append(node('p','paper-hint',hint));
    }
    if (group.type==='table') {
      const scroller=node('div','table-scroll');
      const table=node('table');
      group.rows.forEach((row,i)=>{
        const tr=node('tr');
        for (const value of row) {
          const td=node(i===0?'th':'td');fill(td,value,group);tr.append(td);
        }
        table.append(tr);
      });
      scroller.append(table);card.append(scroller);
    } else {
      const items=node(group.type==='notes'?'ul':'div','paper-lines');
      for(const [value] of group.rows){
        const line=node(group.type==='notes'?'li':'p');fill(line,value,group);items.append(line);
      }
      card.append(items);
    }
    if(result)for(const q of group.questions) {
      const row=result.rows[part][q.num-offset-1];
      const label=row.right===null?'Chưa có đáp án':row.right?'Đúng':'Đáp án: '+row.expected;
      const feedback=node('div','paper-feedback '+(row.right===null?'note':row.right?'correct':'wrong'));
      feedback.append(node('strong','',q.num+'. '+label));
      if(row.warning)feedback.append(node('span','',row.warning));
      if(row.explanation)feedback.append(node('p','note',row.explanation));
      card.append(feedback);
    }
    right.append(card);
  }
}
