import { displayAnswer,problem } from './paper-format.js';

const node=(tag,cls,value)=>{
  const n=document.createElement(tag);if(cls)n.className=cls;
  if(value!==undefined)n.textContent=value;
  return n;
};
function markable(value) {
  const n=node('span','',value); n.dataset.markable=''; return n;
}

// Directions are presentation only. The source task, answer keys and scoring stay in the paper.
const tasks={
  headings:'Choose a heading for each paragraph from the list below.',
  information:'Which paragraph contains each piece of information?',
  features:'Match each statement with the appropriate option below.',
  matching:'Match each item with an option from the list.',
  endings:'Choose the correct ending for each sentence.',
  map:'Label the map below.', plan:'Label the plan below.', diagram:'Label the diagram below.',
  form:'Complete the form below.', notes:'Complete the notes below.', table:'Complete the table below.',
  flow:'Complete the flow chart below.', summary:'Complete the summary below.',
  sentence:'Complete the sentences below.', short:'Answer the questions below.',
  tfng:'Do the statements agree with the information in the passage?',
  ynng:'Do the statements reflect the views of the writer?'
};
const counts=['','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN'];
const count=n=>counts[n] || String(n);
function answerLimit({maxWords:w,maxNumbers:n}) {
  const words=w ? count(w)+(w===1?' WORD':' WORDS') : '';
  const numbers=n ? count(n)+(n===1?' NUMBER':' NUMBERS') : '';
  if (words && numbers) return 'NO MORE THAN '+words+' AND/OR '+(n===1?'A NUMBER':numbers);
  if (!words && !numbers) return '';
  return (w||n)===1 && (w===0||n===0) ? (words||numbers)+' ONLY' : 'NO MORE THAN '+(words||numbers);
}
function codeList(codes,prompt) {
  // Only compress a list if every intervening code actually exists.
  if(codes.length===1)return {list:codes[0],supplied:prompt.split(/\W+/).includes(codes[0])};
  const roman='i ii iii iv v vi vii viii ix x xi xii xiii xiv xv xvi xvii xviii xix xx'.split(' ');
  const series=/^[A-Z]$/.test(codes[0]) ? [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'] : roman;
  const start=series.indexOf(codes[0]);
  const consecutive=start>=0 && codes.every((c,i)=>series[start+i]===c);
  const range=codes[0]+'–'+codes.at(-1);
  const names=codes.slice(0,-1).join(', ')+' or '+codes.at(-1);
  const normalized=prompt.replace(/\s*[-–—]\s*/g,'–').replace(/,?\s+or\s+/g,' or ').replace(/,\s*/g,', ');
  return {list:consecutive && codes.length>=4 ? range : names,
    supplied:normalized.includes(names) || (consecutive && normalized.includes(range))};
}
function statementKey(views) {
  return views ? [
    ['YES','The writer supports the statement.'],
    ['NO','The writer expresses the opposite view.'],
    ['NOT GIVEN','The writer’s view on this point is unclear or unstated.']
  ] : [
    ['TRUE','The passage confirms the statement.'],
    ['FALSE','The passage contradicts the statement.'],
    ['NOT GIVEN','The passage neither confirms nor contradicts the statement.']
  ];
}
export function questionDirections(group,reading) {
  const {type,questions,codes}=group;
  const first=questions[0].num,last=questions.at(-1).num;
  const heading=first===last ? 'Question '+first : 'Questions '+first+'–'+last;
  // An extracted sheet may still refer to its printed numbering or a separate answer sheet.
  let prompt=group.instruction
    .replace(/^Questions?\s+\d+(?:\s*(?:[-–—]|and)\s*\d+)?(?:[.:]\s*|\s+|$)/i,'')
    .replace(/\bWrite your answers? in box(?:es)? \d+(?:\s*(?:[-–—]|and)\s*\d+)? on your answer sheet\.?/gi,'')
    .replace(/,?\s+in box(?:es)? \d+(?:\s*(?:[-–—]|and)\s*\d+)? on your answer sheet/gi,'').trim();
  if(prompt===group.title || /^Complete the answer\.?$/i.test(prompt)) prompt='';
  const lines=[];
  let definitions=[];
  if(type==='tfng'||type==='ynng') {
    const views=type==='ynng';
    if(!prompt || /^(?:write|choose)\s+(?:true|yes)\b/i.test(prompt)) lines.push(tasks[type]);
    if(prompt) lines.push(prompt);
    if(!/\b(?:true|yes)\s+(?:if|when|means)\b/i.test(prompt)) definitions=statementKey(views);
  } else if(codes.length) {
    const {list,supplied}=codeList(codes,prompt);
    const unit=type==='headings'||codes.every(c=>/^\d+$/.test(c)) ? 'number' :
      codes.every(c=>/^[A-Z]$/.test(c)) ? 'letter' : 'code';
    if(type==='choice'||type==='multi'){
      const multi=type==='multi';
      if(/^(?:choose|write) (?:the correct |one |two |three )?(?:letter|answer)s?\.?$/i.test(prompt)) prompt='';
      prompt=prompt.replace(/\s*Write one letter per gap\.$/i,'').trim();
      if(!supplied)lines.push(multi?'Choose '+count(questions.length)+' '+unit+'s from '+list+'.':
        'Choose the correct '+unit+', '+list+'.');
      if(prompt)lines.push(prompt);
    } else {
      if(!prompt || /^(write|use) /i.test(prompt))lines.push(tasks[type]);
      if(type==='headings')prompt=prompt.replace('Write '+list+'.','Write the correct number, '+list+'.');
      if(prompt)lines.push(prompt);
      if(!supplied)lines.push('Write the correct '+unit+', '+list+'.');
      if(first!==last && !/\b(?:more than once|only once|once only|at most once|repeat|reuse)\b/i.test(prompt)){
        if(!group.reuse||group.unordered)lines[lines.length-1]+=' Use each '+unit+' only once.';
        else if(group.explicitReuse)lines.push('NB You may use a '+unit+' more than once.');
      }
    }
  } else {
    const limit=answerLimit(group);
    const hasLimit=/\b(?:no more than|up to|at most|(?:one|two|three|four|five|six|seven|eight|nine|ten|a|\d+)\s+(?:words?|numbers?))\b/i.test(prompt);
    if(!prompt || (hasLimit && /^(?:write|use|choose|no more than|one word|one number)\b/i.test(prompt))) {
      const single={short:'Answer the question below.',sentence:'Complete the sentence below.'};
      lines.push(first===last && single[type] || tasks[type]);
    }
    if(prompt)lines.push(prompt);
    if(limit && !hasLimit)lines.push((reading?'Choose ':'Write ')+limit+(reading?' from the passage':'')+' for each answer.');
  }
  return {heading,lines,definitions};
}
function directionsBlock(group,reading) {
  const {heading,lines,definitions}=questionDirections(group,reading);
  const box=node('header','group-heading');
  box.append(node('h3','',heading));
  const instruction=node('p','group-instruction');
  // Keep the text selectable and markable, including emphasised answer constraints.
  const parts=lines.join('\n').split(/\b((?:NO MORE THAN )?(?:[A-Z]+|\d+) (?:WORDS?|NUMBERS?|LETTERS?|CODES?)(?: (?:AND\/OR|OR) (?:[A-Z]+|\d+) NUMBERS?)?(?: ONLY)?|TRUE|FALSE|NOT GIVEN|YES|NO|[A-Z]+[–-][A-Z]+|[ivxl]+[–-][ivxl]+)\b/g);
  if(!parts.at(-1))parts.pop();
  let remaining=group.instruction.split(/\s+/).length;
  parts.forEach((text,i)=>{
    if(!text)return;
    const span=markable(text);
    const size=i===parts.length-1 ? remaining : Math.min(remaining,(text.match(/\S+/g)||[]).length);
    span.dataset.sourceWords=size;remaining-=size;
    if(i%2)span.className='constraint';
    instruction.append(span);
  });
  box.append(instruction);
  if(definitions.length){
    const key=node('dl','statement-key');
    for(const [label,meaning] of definitions) key.append(node('dt','',label),node('dd','',meaning));
    box.append(key);
  }
  return box;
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
    card.append(directionsBlock(group,reading));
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
      if(group.type==='headings') options.append(node('strong','','List of Headings'));
      for (const [key,label] of group.options){
        const item=node('div');
        item.append(node('b','',key),markable(label));options.append(item);
      }
      card.append(options);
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
