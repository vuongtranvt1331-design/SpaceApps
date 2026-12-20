import {advance, createRound, parseNames} from './picker.js';
import {createStage} from './stage.js';

import {createRevolver} from './revolver.js';
import {createRace} from './race.js';
import {createEffects} from './effects.js';

const $ = id => document.getElementById(id);
const machine = document.querySelector('.machine');
const stage = createStage($('stage'));
const sample = ['Minh Khôi','Khánh Linh','Gia Huy','Bảo Ngọc','Đức Anh','Phương Thảo','Nhật Minh','Hà My'];
const key = 'spacesuite:tools:v1:' + JSON.stringify(window.SpaceSuite?.profile() || '');
const timeFmt = new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const dateFmt = new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric'});
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const svg = name => {
  const icon = document.createElementNS('http://www.w3.org/2000/svg','svg');
  const use = document.createElementNS(icon.namespaceURI,'use');
  icon.setAttribute('aria-hidden','true');
  use.setAttribute('href','#'+name);
  icon.append(use);
  return icon;
};
function element(tag,cls,content){
  const e=document.createElement(tag);
  e.className=cls;
  if(content!==undefined)e.textContent=content;
  return e;
}
function warn(message){
  $('warning').textContent=message;
  $('warning').hidden=false;
}
function label(id,name,icon){
  const control=$(id);
  control.setAttribute('aria-label',name);
  control.title=name;
  control.querySelector('use')?.setAttribute('href','#'+icon);
}
function pressed(id,value){ $(id).setAttribute('aria-pressed',String(value)); }
function readBook(){
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(data && Array.isArray(data.classes) && data.classes[data.active] && data.classes.every(c=>{
      const s=c.round;
      const valid=i=>Number.isInteger(i)&&i>=0&&i<s.names.length;
      return typeof c.title==='string' && Array.isArray(s.names) && s.names.length &&
        s.names.every(n=>typeof n==='string') && s.queue.every(valid) && s.done.every(valid) &&
        Array.isArray(s.history) && s.history.every(h=>valid(h.index)&&Number.isFinite(h.at)) &&
        ['ready','picked','complete'].includes(s.phase) && s.slots>=2 && s.slots<=10;
    }))return data;
  }catch{ /* The page is also usable with storage disabled. */ }
  return {active:0,classes:[{title:'Lớp mẫu',round:createRound(sample,{mode:'revolver'})}],audio:true};
}
const book=readBook();
// Keep a pending turn and every saved class when adding the new modes.
for(const group of book.classes){
  const s=group.round;
  if(!s.lanes && s.mode==='step' && !s.opened && s.phase==='ready')s.mode='revolver';
  s.lanes??=10;
  s.tricks??=true;
  s.seconds??=13;
}
let room=book.classes[book.active];
let busy=false,viewLog=false,editingNew=false;
function save(){
  try{localStorage.setItem(key,JSON.stringify(book));}
  catch{warn('Không thể lưu lớp trên thiết bị này. Các thay đổi chỉ được giữ trong lần mở này.');}
}

// A tiny sprite for each roster number. Names always go through textContent.
const face=[
 '     kkkkkk     ',
 '    khhhhhhk    ',
 '    khhcwwwk    ',
 '   kkkkkkkkkk   ',
 ' kkhhhhhhhhhhkk ',
 'khhhhhhhhhhhhhhk',
 ' kkkkkkkkkkkkkk ',
 '  kffffffffffk  ',
 '  kffkkffkkffk  ',
 '  kffkkffkkffk  ',
 '  kppffmmffppk  ',
 '   kffmmmmffk   ',
 '    kkkkkkkk    ',
 '   kccwwccckk   ',
 '  kcccwwccccck  ',
 '  kkkkkkkkkkkk  '
];
const hats=[
 ['#eb8b46','#ffe49b','#ffcb8a','#d54439'],['#2eab9b','#93efc3','#ffdeb9','#ffb53f'],
 ['#c75e68','#ffb481','#ffa77a','#5baeee'],['#9773da','#e6b3fd','#ffddaf','#45c9af'],
 ['#458ede','#93d8ff','#d78961','#f9cf57'],['#bf6a46','#ffd592','#f5bc8e','#5dd6a9'],
 ['#e6a938','#fff3ae','#ffdb95','#db4c60'],['#cf5d91','#ffb5cc','#fbc39f','#8c63d9']
];
const sprites=new Map();
function avatar(index){
  const sprite=index%(hats.length*3);
  if(sprites.has(sprite))return sprites.get(sprite).cloneNode();
  const pic=document.createElement('canvas');
  pic.width=pic.height=16;pic.setAttribute('aria-hidden','true');
  const ctx=pic.getContext('2d');
  const [h,w,f,c]=hats[index%hats.length];
  const colors={h,w,f,c,k:'#1b1125',p:'#e88371',m:'#fff4d9'};
  face.forEach((row,y)=>{for(let x=0;x<16;x++){
    let ch=row[x];
    if(index%3===1 && y===0)continue;
    if(y===3 && x>3 && x<12)ch='c';
    if(y===4 && x>3 && x<11)ch='w';
    if(colors[ch]){ctx.fillStyle=colors[ch];ctx.fillRect(x,y,1,1);}
  }});
  const img=new Image(32,32);
  img.src=pic.toDataURL();
  img.alt='';
  sprites.set(sprite,img);
  return img;
}
function person(s,index,isLog=false){
  const node=element(isLog?'div':'button','person');
  const id=String(index+1).padStart(2,'0');
  node.append(element('span','no',id),avatar(index),element('span','name',s.names[index]));
  if(!isLog){
    const selected=s.queue[0]===index && (s.mode==='step'||s.mode==='revolver'||s.phase==='picked');
    const done=s.done.includes(index);
    if(selected){
      node.setAttribute('aria-current','true');
      node.append(svg('star'));
    }else if(done){
      node.classList.add('done');
      node.append(svg('ok'));
    }
    node.dataset.index=index;
    node.disabled=busy || s.mode==='race'||s.mode==='quick'||s.phase!=='ready'||(s.noRepeat&&done);
    node.title=node.disabled?s.names[index]:'Mời '+s.names[index]+' lên lượt';
  }
  return node;
}
function renderList(){
  const s=room.round;
  $('count').textContent=s.names.length;
  $('progress').max=s.names.length;
  $('progress').value=s.done.length;
  $('score').textContent=s.done.length+' / '+s.names.length;
  $('roster').hidden=viewLog;
  $('history').hidden=!viewLog;
  $('rosterActions').hidden=viewLog;
  $('historyActions').hidden=!viewLog;
  $('empty').hidden=!viewLog||s.history.length!==0;
  pressed('rosterTab',!viewLog);pressed('historyTab',viewLog);
  $('clear').disabled=$('export').disabled=!s.history.length||busy;
  const list=$(viewLog?'history':'roster'),nodes=document.createDocumentFragment();
  if(viewLog){
    for(const item of s.history){
      const row=element('li',''),node=person(s,item.index,true);
      const today=dateFmt.format(item.at)===dateFmt.format(Date.now());
      const time=element('time','',today?timeFmt.format(item.at):dateFmt.format(item.at));
      time.dateTime=new Date(item.at).toISOString();
      time.title=dateFmt.format(item.at)+' · '+timeFmt.format(item.at);
      node.append(time);row.append(node);nodes.append(row);
    }
  }else{
    // Display the live order. Roster numbers stay fixed even after shuffling.
    const indices=s.noRepeat?[...s.queue,...s.done]:s.queue;
    const order=s.mode==='quick'?[...s.names.keys()]:indices;
    for(const index of order){
      const li=element('li','');
      li.append(person(s,index));
      nodes.append(li);
    }
  }
  list.replaceChildren(nodes);
  const active=list.querySelector('[aria-current]');
  if(active){
    const pane=$('list');
    const top=active.getBoundingClientRect().top-pane.getBoundingClientRect().top;
    if(top<0 || top+active.offsetHeight>pane.clientHeight)pane.scrollTop+=top-10;
  }
}

const modes=['revolver','race','step','quick'];
const effects=createEffects(()=>book.audio);
const gun=createRevolver($('gunArt'),effects.cue);
const track=createRace($('track'),effects.cue);
const bell=effects.bell;
const isGun=s=>s.mode==='revolver'||s.mode==='quick';
function runners(s){
  return (s.heat||s.queue.slice(0,s.lanes)).map(index=>({index,name:s.names[index]}));
}
function buttonText(id,text,icon){
  $(id).querySelector('span').textContent=text;
  $(id).querySelector('use').setAttribute('href','#'+icon);
}
function render(){
  const s=room.round;
  const picked=s.phase==='picked', complete=s.phase==='complete', quick=s.mode==='quick';
  const racing=s.mode==='race', ready=!busy&&s.phase==='ready';
  machine.dataset.phase=s.phase;
  machine.dataset.mode=s.mode;
  machine.setAttribute('aria-busy',String(busy));
  for(const mode of modes){
    pressed(mode,mode===s.mode);
    $(mode).disabled=!ready;
  }
  $('settings').disabled=!ready;
  for(const id of ['classes','editClass','reset'])$(id).disabled=busy||picked;
  for(const id of ['historyTab','rosterTab'])$(id).disabled=busy;
  $('mix').disabled=!ready||s.queue.length<2||quick;
  $('mix').hidden=quick||complete||racing;
  $('spin').hidden=quick||picked||complete;
  $('pass').hidden=complete||(quick&&!picked);
  $('ranking').hidden=!(racing&&picked&&s.ranking?.length);
  const controls=document.querySelector('.controls');
  controls.dataset.layout=picked?($('ranking').hidden?'answer':'ranked'):quick||complete?'solo':'step';
  controls.hidden=racing&&busy;
  $('raceActions').hidden=!controls.hidden;
  $('spin').disabled=!ready||quick||(racing&&s.queue.length<2);
  $('pass').disabled=busy||complete||(!picked&&!racing&&(quick||s.queue.length<2));
  $('draw').disabled=busy;
  $('wheel').disabled=!ready||racing;
  const verb=racing?'Xuất phát':quick?'Gọi nhanh':isGun(s)?'Bóp cò':'Mở một nấc';
  $('wheel').setAttribute('aria-label',verb);
  buttonText('draw',complete?'Vòng mới':picked?'Đã trả lời':verb,
    complete?'rotate':picked?'ok':quick?'bolt':racing?'flag':isGun(s)?'cylinder':'star');
  $('draw').querySelector('kbd').hidden=picked||complete;
  buttonText('spin',racing?'Trộn tên':isGun(s)?'Nạp lại':'Xoay lại',racing?'shuffle':'rotate');
  $('spin').title=racing?'Bốc thăm lại các làn đua':'Xoay lại từ nấc đầu (R)';
  buttonText('pass',picked?'Bỏ qua':racing?'Thiết lập':'Chuyển lượt',racing&&!picked?'gear':'skip');
  $('pass').title=picked?'Bỏ qua và giữ bạn trong danh sách':racing?'Số ngựa, thời gian và bẫy':'Đổi người mà không mở nấc';
  $('turn').textContent=complete?'Đã đủ lượt':quick?s.queue.length+' học sinh':
    'Nấc '+(picked?s.opened:s.opened+1)+' / '+s.slots;
  $('cue').textContent=complete?'Hoàn thành':picked?(racing?'Về nhất · Mời trả lời':'Mời bạn trả lời'):quick?'Gọi ngẫu nhiên':'Đến lượt';
  const index=s.queue[0];
  let name=complete?'Cả lớp đã trả lời!':(racing||quick)&&!picked?'Ai sẽ được gọi?':s.names[index];
  if((picked||(!quick&&!racing&&!complete))&&s.names.indexOf(name)!==s.names.lastIndexOf(name))name+=' · #'+(index+1);
  showName(name);
  $('guide').textContent=complete?'Vòng mới vẫn giữ lịch sử trả lời.':
    picked?'Chọn Bỏ qua để gọi lại bạn này sau.':
    racing?runners(s).length+' ngựa · 1.000 m · '+s.seconds+' giây · Bạn về nhất trả lời.':
    quick?'Một lần quay chọn ngẫu nhiên một bạn'+(s.noRepeat?' chưa trả lời.':'.'):
    isGun(s)?(s.auto?'Nghe tiếng tách thì chuyển lượt. Khi có hiệu lệnh, mời bạn trả lời.':'Bóp cò từng nấc hoặc chuyển sang bạn tiếp theo.'):
    s.opened?(s.auto?'Ô trống! Đã chuyển sang bạn kế tiếp.':'Ô trống! Mở tiếp hoặc chuyển lượt.') :
    s.auto?'Trúng sao thì trả lời, ô trống thì chuyển lượt.':'Mở trúng sao để trả lời. Bạn tự chuyển lượt.';
  renderList();
  $('track').hidden=!racing||complete;
  $('stage').hidden=s.mode!=='step';
  $('gunArt').hidden=!isGun(s);
  if(racing){
    const group=runners(s);
    $('track').setAttribute('aria-label','Đường đua 1.000 m · '+group.map(r=>r.name).join(', '));
    track.show(group,s.ranking);
  }else if(isGun(s))gun.show(s);
  else stage.show(s);
}
function showName(name){
  $('student').textContent=name;
  $('student').parentElement.classList.toggle('long',name.length>18);
  $('student').parentElement.classList.toggle('very-long',name.length>34);
}
function renderClasses(){
  $('classes').replaceChildren(...book.classes.map((c,i)=>new Option(c.title,String(i))),new Option('＋ Thêm lớp…','new'));
  $('classes').value=String(book.active);
}
function switchClass(index){
  book.active=index;
  room=book.classes[index];
  viewLog=false;
  $('list').scrollTop=0;
  renderClasses();render();save();
}

function mutedByHub(){return window.SpaceEffects?.gain()===0;}
function soundIcon(){
  const on=book.audio&&!mutedByHub();
  label('audio',on?'Tắt âm thanh':'Bật âm thanh',on?'sound':'muted');
}
$('audio').onclick=()=>{
  if(mutedByHub()){warn('SPACE-APP đang tắt âm thanh. Hãy tăng âm lượng ở trang chính để nghe hiệu ứng.');return;}
  book.audio=!book.audio;save();soundIcon();
  if(!book.audio)effects.silence();
  else bell([[659,0],[988,.085]]);
};
window.addEventListener('storage',soundIcon);
function particles(id,num){
  const layer=$(id);
  layer.replaceChildren();
  if(reduce.matches)return;
  for(let i=0;i<num;i++){
    const p=element('i','');
    p.style.left=(i+Math.random())*100/num+'%';
    if(id==='sparkles'){
      p.style.top=(Math.random()*46+1)+'%';
      p.style.animationDelay=-(Math.random()*3.2)+'s';
    }else{
      p.style.background=['#ffd96c','#fc8873','#fffac7','#52ebc7'][i%4];
      p.style.animationDelay=(Math.random()*.34)+'s';
      p.style.animationDuration=(Math.random()*.8+1.1)+'s';
    }
    layer.append(p);
  }
}
async function animatePick(before,after,kind){
  const draw=kind==='draw', quick=before.mode==='quick';
  if(before.mode==='race'){
    $('guide').textContent='Thòng lọng ghìm ngựa dẫn đầu. Bẫy ngã có thể làm ngã cả ngựa chạy sát bên.';
    await track.play(runners(before),after.queue[0],{
      duration:before.seconds,tricks:before.tricks,
      onRanking:ranking=>{after.ranking=ranking;save();}
    }).then(result=>{after.ranking=result.ranking;save();});
    return;
  }
  $('guide').textContent=quick?'Đang chọn học sinh…':isGun(before)?
    (draw?'Đang xoay ổ…':'Đang nạp đạn…'):'Vòng quay đang xoay…';
  if(!isGun(before)){
    const ticks=reduce.matches?1:draw?2:6;
    bell(Array.from({length:ticks},(_,i)=>[400+i%2*120,(i/ticks)**1.4*(draw ? .46 : .7),.06]));
  }
  let frame;
  if(quick&&!reduce.matches){
    let i=0;
    frame=setInterval(()=>showName(before.names[before.queue[i++%before.queue.length]]),92);
  }
  try{await (isGun(before)?gun:stage).play(before,after,kind);}
  finally{clearInterval(frame);}
}
async function act(action){
  if(busy)return;
  const before=room.round;
  const after=advance(before,action);
  if(before===after)return;
  $('confetti').replaceChildren();
  const reload=before.mode==='revolver' && after.phase==='ready' &&
    ['skip','confirm','reset'].includes(action.type);
  if(action.type==='draw'||action.type==='spin'||reload){
    effects.unlock();
    busy=true;
    if(reload)room.round=after;
    render();
    // Save before playing so closing the page never rerolls a selected name.
    room.round=after;
    save();
    try{await animatePick(before,after,reload?'spin':action.type);}
    finally{busy=false;render();}
    if(after.phase==='picked'){
      particles('confetti',56);
      bell([[523,0,.24],[659,.1,.2],[784,.19,.25],[1047,.28,.46]]);
    }else if(action.type==='draw'&&!isGun(before))bell([[330,0,.14]]);
    return;
  }
  room.round=after;
  save();render();
  if(after.phase==='complete')bell([[523,0],[784,.11],[1047,.24,.43]]);
  else bell([[590,0,.07]]);
}
function primary(){
  if(busy)return;
  const phase=room.round.phase;
  act({type:phase==='picked'?'confirm':phase==='complete'?'reset':'draw',at:Date.now()});
}
$('draw').onclick=primary;
$('wheel').onclick=primary;
$('spin').onclick=()=>act({type:room.round.mode==='race'?'shuffle':'spin'});
$('pass').onclick=()=>{
  if(room.round.phase==='picked')act({type:'skip'});
  else if(room.round.mode==='race')$('settings').click();
  else act({type:'pass'});
};
$('mix').onclick=()=>act({type:'shuffle'});
for(const id of modes)$(id).onclick=()=>act({type:'settings',mode:id});
$('lasso').onclick=()=>track.effect('lasso');
$('fall').onclick=()=>track.effect('fall');
$('fastFinish').onclick=()=>track.effect('finish');
$('ranking').onclick=()=>{
  const s=room.round;
  $('rankList').replaceChildren(...s.ranking.map((result,i)=>{
    const li=element('li','place');
    li.append(element('b','position',String(i+1).padStart(2,'0')),
      element('span','',s.names[result.index]+' · #'+(result.index+1)),
      element('strong','',result.time.toFixed(2).replace('.',',')+' s'));
    return li;
  }));
  $('resultBoard').showModal();
};
$('rerun').onclick=()=>{
  $('resultBoard').close();
  room.round=advance(room.round,{type:'skip'});
  room.round=advance(room.round,{type:'shuffle'});
  render();
  primary();
};
$('roster').onclick=e=>{
  const target=e.target.closest('button[data-index]');
  if(target&&!target.disabled)act({type:'select',index:Number(target.dataset.index)});
};
for(const id of ['historyTab','rosterTab'])$(id).onclick=()=>{
  if(busy)return;
  viewLog=id==='historyTab';
  $('list').scrollTop=0;renderList();
};
$('reset').onclick=async()=>{
  if(room.round.phase!=='complete' && (room.round.done.length||room.round.opened) &&
    !await ask('Bắt đầu vòng mới?','Cả lớp sẽ được gọi lại từ đầu. Lịch sử trả lời vẫn được giữ.','Vòng mới'))return;
  act({type:'reset'});
};
$('clear').onclick=async()=>{
  if(!await ask('Xóa lịch sử lớp này?','Danh sách và tiến độ vòng hiện tại vẫn được giữ.','Xóa lịch sử'))return;
  room.round.history=[];save();renderList();
};
$('export').onclick=()=>{
  const s=room.round;
  const lines=[room.title,'LỊCH SỬ TRẢ LỜI','', ...s.history.map(h=>
    dateFmt.format(h.at)+' '+timeFmt.format(h.at)+' · #'+(h.index+1)+' '+s.names[h.index]+' · '+
    (h.mode==='race'?'Đua ngựa 1.000 m'+(h.time?' · '+h.time.toFixed(2)+' s':''):
      h.mode==='quick'?'Gọi nhanh':(h.mode==='revolver'?'Cò súng':'Vòng sao')+' · Nấc '+h.opened+'/'+h.slots))];
  const link=element('a','');
  link.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
  link.download='Tools - '+room.title.replace(/[\\/:*?"<>|]/g,' ')+'.txt';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};

// Native dialogs keep keyboard focus and Escape within the active form.
function ask(title,details,button){
  const d=$('confirm');
  $('confirmTitle').textContent=title;
  $('confirmDetails').textContent=details;
  $('approve').textContent=button;
  d.returnValue='';
  return new Promise(resolve=>{
    d.addEventListener('close',()=>resolve(d.returnValue==='ok'),{once:true});
    d.showModal();
  });
}
for(const button of document.querySelectorAll('[data-close]')){
  button.onclick=()=>button.closest('dialog').close();
}
for(let n=2;n<=10;n++)$('slots').add(new Option(n,n));
for(let n=4;n<=10;n++)$('lanes').add(new Option(n,n));
$('settings').onclick=()=>{
  const s=room.round;
  const racing=s.mode==='race',quick=s.mode==='quick';
  $('optionsTitle').textContent=racing?'Thiết lập đường đua':quick?'Gọi nhanh':isGun(s)?'Cò súng cao bồi':'Vòng sao';
  for(const id of ['slots','lanes','seconds'])$(id).value=String(s[id]);
  for(const id of ['auto','noRepeat','tricks'])$(id).checked=s[id];
  for(const id of ['lanes','seconds','tricks'])$(id).closest('.option').hidden=!racing;
  for(const id of ['slots','auto'])$(id).closest('.option').hidden=racing||quick;
  $('keyHelp').hidden=racing||quick;
  document.querySelector('label[for="slots"] small').textContent=isGun(s)?
    'Mỗi lần nạp có một viên trong ổ.':'Mỗi vòng quay có một ngôi sao bí mật.';
  $('modeHelp').textContent=racing?'Bạn về nhất được mời trả lời. Các bạn chưa vào đường đua vẫn có tên trong lớp.':
    quick?'Gọi nhanh chọn một bạn ngẫu nhiên sau mỗi lần quay.':
    'Bạn có thể bấm vào một tên trong danh sách để chọn người bắt đầu.';
  $('options').showModal();
};
$('optsForm').onsubmit=e=>{
  e.preventDefault();
  $('options').close();
  act({type:'settings',slots:Number($('slots').value),auto:$('auto').checked,noRepeat:$('noRepeat').checked,
    lanes:Number($('lanes').value),seconds:Number($('seconds').value),tricks:$('tricks').checked});
};
function editMessage(message=''){
  $('editMessage').textContent=message;
  $('editMessage').hidden=!message;
}
function countNames(){
  $('editorCount').textContent='('+parseNames($('names').value).length+')';
  editMessage();
}
function edit(newRoom){
  editingNew=newRoom;
  $('className').value=newRoom?'':room.title;
  $('names').value=newRoom?'':room.round.names.join('\n');
  $('editTitle').textContent=newRoom?'Thêm lớp':'Sửa danh sách';
  $('newClass').hidden=newRoom;
  $('deleteClass').hidden=newRoom;
  countNames();
  if(!$('editor').open)$('editor').showModal();
  if(newRoom)$('className').focus();
}
$('classes').onchange=()=>{
  if($('classes').value==='new'){
    $('classes').value=String(book.active);
    edit(true);
  }else switchClass(Number($('classes').value));
};
$('editClass').onclick=()=>edit(false);
$('newClass').onclick=()=>edit(true);
$('names').oninput=countNames;
$('sample').onclick=()=>{$('names').value=sample.join('\n');countNames();};
$('loadFile').onclick=()=>$('classFile').click();
$('classFile').onchange=async()=>{
  const file=$('classFile').files[0];
  $('classFile').value='';
  if(!file)return;
  if(file.size>262144||!file.name.toLowerCase().endsWith('.txt'))return editMessage('Chọn tệp .txt dưới 256 KB.');
  try{
    const content=await file.text();
    if(!$('editor').open)return;
    $('names').value=content;countNames();
  }catch{editMessage('Không đọc được tệp. Hãy dán danh sách vào ô tên.');}
};
$('rosterForm').onsubmit=async e=>{
  e.preventDefault();
  const title=$('className').value.trim();
  const names=parseNames($('names').value);
  if(!title||!names.length)return editMessage('Nhập tên lớp và ít nhất một học sinh.');
  if(names.some(n=>n.length>80))return editMessage('Mỗi tên dài tối đa 80 ký tự. Hãy kiểm tra dấu ngăn cách.');
  if(book.classes.some(c=>(editingNew||c!==room)&&c.title.toLocaleLowerCase('vi')===title.toLocaleLowerCase('vi')))
    return editMessage('Tên lớp này đã có. Hãy chọn tên lớp khác.');
  let index=book.active;
  if(editingNew){
    index=book.classes.push({title,round:createRound(names,room.round)})-1;
  }else{
    if(JSON.stringify(names)!==JSON.stringify(room.round.names)){
      if((room.round.history.length||room.round.done.length||room.round.opened) &&
        !await ask('Thay danh sách học sinh?','Thay tên hoặc thứ tự sẽ bắt đầu lại và xóa lịch sử của lớp này. Thêm lớp mới nếu muốn giữ lớp cũ.','Thay danh sách'))return;
      room.round=advance(room.round,{type:'roster',names});
    }
    room.title=title;
  }
  $('editor').close();switchClass(index);
};
$('deleteClass').onclick=async()=>{
  if(!await ask('Xóa '+room.title+'?','Danh sách và lịch sử của lớp này sẽ bị xóa khỏi thiết bị.','Xóa lớp'))return;
  book.classes.splice(book.active,1);
  if(!book.classes.length)book.classes.push({title:'Lớp mẫu',round:createRound(sample,{mode:'revolver'})});
  $('editor').close();switchClass(0);
};
const fsTarget=document.documentElement;
function updateFull(){
  const full=document.fullscreenElement||document.webkitFullscreenElement;
  label('fullscreen',full?'Thoát toàn màn hình':'Toàn màn hình',full?'shrink':'full');
}
$('fullscreen').hidden=!(fsTarget.requestFullscreen||fsTarget.webkitRequestFullscreen);
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement)
      await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await (fsTarget.requestFullscreen||fsTarget.webkitRequestFullscreen).call(fsTarget);
  }catch{warn('Thiết bị này không hỗ trợ chế độ toàn màn hình.');}
};
document.addEventListener('fullscreenchange',updateFull);
document.addEventListener('webkitfullscreenchange',updateFull);
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||
     e.target.closest('textarea,select,input,[contenteditable]'))return;
  if(e.code==='Space'){
    if(e.target.closest('a,button')&&!e.target.closest('#draw,#wheel'))return;
    e.preventDefault();
    if(!e.repeat&&room.round.phase!=='picked')primary();
  }
  if(e.code==='KeyR'&&!e.repeat&&!$('spin').disabled&&room.round.mode!=='race')act({type:'spin'});
});
document.addEventListener('pointerup',e=>{
  if(e.target.closest('button')&&!e.target.closest('dialog'))e.target.closest('button').blur();
});
for(const icon of document.querySelectorAll('svg'))icon.setAttribute('aria-hidden','true');
particles('sparkles',24);
renderClasses();soundIcon();render();save();
window.SpaceSuite?.ready();
