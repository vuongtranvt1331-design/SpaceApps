import {advance, createRound, parseNames} from './picker.js';
import {createStage} from './stage.js';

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
  return {active:0,classes:[{title:'Lớp mẫu',round:createRound(sample)}],audio:true};
}
const book=readBook();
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
    const selected=s.queue[0]===index && (s.mode==='step'||s.phase==='picked');
    const done=s.done.includes(index);
    if(selected){
      node.setAttribute('aria-current','true');
      node.append(svg('star'));
    }else if(done){
      node.classList.add('done');
      node.append(svg('ok'));
    }
    node.dataset.index=index;
    node.disabled=busy || s.mode==='quick'||s.phase!=='ready'||(s.noRepeat&&done);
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

function render(){
  const s=room.round;
  const picked=s.phase==='picked', complete=s.phase==='complete', quick=s.mode==='quick';
  const ready=!busy && s.phase==='ready';
  machine.dataset.phase=s.phase;
  machine.setAttribute('aria-busy',String(busy));
  pressed('step',!quick);pressed('quick',quick);
  for(const id of ['step','quick','mix','settings'])$(id).disabled=!ready;
  for(const id of ['classes','editClass','reset'])$(id).disabled=busy || picked;
  $('mix').disabled=!ready||s.queue.length<2 || quick;
  $('mix').hidden=quick||complete;
  $('spin').hidden=quick||picked||complete;
  $('pass').hidden=complete||(quick&&!picked);
  document.querySelector('.controls').dataset.layout=picked?'answer':quick||complete?'solo':'step';
  $('spin').disabled=!ready||quick;
  $('pass').disabled=busy||complete||(!picked&&(quick||s.queue.length<2));
  $('draw').disabled=busy;
  $('wheel').disabled=!ready;
  $('wheel').setAttribute('aria-label',quick?'Gọi nhanh':'Mở một nấc');
  $('draw').querySelector('use').setAttribute('href',picked?'#ok':quick?'#bolt':'#star');
  $('draw').querySelector('span').textContent=complete?'Vòng mới':picked?'Đã trả lời':quick?'Gọi nhanh':'Mở một nấc';
  $('draw').querySelector('kbd').hidden=picked||complete;
  $('pass').querySelector('span').textContent=picked?'Bỏ qua':'Chuyển lượt';
  $('pass').title=picked?'Bỏ qua và giữ bạn trong danh sách': 'Đổi người mà không mở nấc';
  $('turn').textContent=complete?'Đã đủ lượt':quick?(s.noRepeat?s.queue.length:s.names.length)+' học sinh':
    'Nấc '+(picked?s.opened:s.opened+1)+' / '+s.slots;
  $('cue').textContent=complete?'Hoàn thành':picked?'Mời bạn trả lời':quick?'Gọi ngẫu nhiên':'Đến lượt';
  const index=s.queue[0];
  let name=complete?'Cả lớp đã trả lời!':quick&&!picked?'Ai sẽ được gọi?':s.names[index];
  if((picked||(!quick&&!complete))&&s.names.indexOf(name)!==s.names.lastIndexOf(name))name+=' · #'+(index+1);
  showName(name);
  $('guide').textContent=complete?'Vòng mới vẫn giữ lịch sử trả lời.':
    picked?'Chọn Bỏ qua để gọi lại bạn này sau.':
    quick?'Một lần quay chọn ngẫu nhiên một bạn'+(s.noRepeat?' chưa trả lời.':'.'):
    s.opened?(s.auto?'Ô trống! Đã chuyển sang bạn kế tiếp.':'Ô trống! Mở tiếp hoặc chuyển lượt.') :
    s.auto?'Trúng sao thì trả lời, ô trống thì chuyển lượt.':'Mở trúng sao để trả lời. Bạn tự chuyển lượt.';
  renderList();
  stage.show(s);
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

// Always use the hub's effects bus when running inside SPACE-APP.
let context,bus;
function mutedByHub(){return window.SpaceEffects?.gain()===0;}
function soundIcon(){
  const on=book.audio&&!mutedByHub();
  label('audio',on?'Tắt âm thanh':'Bật âm thanh',on?'sound':'muted');
}
function bell(notes){
  if(!book.audio||mutedByHub())return;
  try{
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==='suspended')void context.resume().catch(()=>{});
    if(!bus){
      bus=context.createGain();
      bus.connect(window.SpaceEffects?.output(context)||context.destination);
    }
    window.SpaceEffects?.output(context);
    bus.gain.value=window.SpaceEffects?0.7:0.065;
    const now=context.currentTime;
    for(const [frequency,delay,duration=.1] of notes){
      const o=context.createOscillator(),gain=context.createGain();
      o.type='triangle';o.frequency.value=frequency;
      o.connect(gain);gain.connect(bus);
      gain.gain.setValueAtTime(.0001,now+delay);
      gain.gain.exponentialRampToValueAtTime(.65,now+delay+.008);
      gain.gain.exponentialRampToValueAtTime(.0001,now+delay+duration);
      o.start(now+delay);o.stop(now+delay+duration+.02);
    }
  }catch{ /* The picker stays usable in silent browsers. */ }
}
$('audio').onclick=()=>{
  if(mutedByHub()){warn('SPACE-APP đang tắt âm thanh. Hãy tăng âm lượng ở trang chính để nghe hiệu ứng.');return;}
  book.audio=!book.audio;save();soundIcon();
  if(!book.audio&&bus)bus.gain.value=0;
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
async function act(action){
  if(busy)return;
  const before=room.round;
  const after=advance(before,action);
  if(before===after)return;
  const draw=action.type==='draw',animate=draw||action.type==='spin';
  $('confetti').replaceChildren();
  if(animate){
    busy=true;
    render();
    // Save the outcome before frames start, so a reload cannot change the draw.
    room.round=after;
    save();
    const quick=draw&&before.mode==='quick';
    $('guide').textContent=quick?'Đang chọn học sinh…':'Vòng quay đang xoay…';
    const ticks=reduce.matches?1:quick?11:draw?2:6;
    const duration=quick ? 1.5 : draw ? .46 : .7;
    bell(Array.from({length:ticks},(_,i)=>[400+(i%2)*120,(i/ticks)**1.4*duration,.06]));
    let frame;
    if(quick&&!reduce.matches){
      let i=0;
      frame=setInterval(()=>showName(before.names[before.queue[i++%before.queue.length]]),92);
    }
    try{await stage.play(before,after,action.type);}
    finally{clearInterval(frame);busy=false;render();}
    if(after.phase==='picked'){
      particles('confetti',56);
      bell([[523,0,.24],[659,.1,.2],[784,.19,.25],[1047,.28,.46]]);
    }else if(draw)bell([[330,0,.14]]);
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
$('spin').onclick=()=>act({type:'spin'});
$('pass').onclick=()=>act({type:room.round.phase==='picked'?'skip':'pass'});
$('mix').onclick=()=>act({type:'shuffle'});
$('step').onclick=()=>act({type:'settings',mode:'step'});
$('quick').onclick=()=>act({type:'settings',mode:'quick'});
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
    (h.mode==='step'?'Nấc '+h.opened+'/'+h.slots:'Gọi nhanh'))];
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
$('settings').onclick=()=>{
  const s=room.round;
  $('slots').value=String(s.slots);
  $('auto').checked=s.auto;
  $('noRepeat').checked=s.noRepeat;
  $('options').showModal();
};
$('optsForm').onsubmit=e=>{
  e.preventDefault();
  $('options').close();
  act({type:'settings',slots:Number($('slots').value),auto:$('auto').checked,noRepeat:$('noRepeat').checked});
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
  if(!book.classes.length)book.classes.push({title:'Lớp mẫu',round:createRound(sample)});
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
  if(e.code==='KeyR'&&!e.repeat&&!$('spin').disabled)act({type:'spin'});
});
document.addEventListener('pointerup',e=>{
  if(e.target.closest('button')&&!e.target.closest('dialog'))e.target.closest('button').blur();
});
for(const icon of document.querySelectorAll('svg'))icon.setAttribute('aria-hidden','true');
particles('sparkles',24);
renderClasses();soundIcon();render();save();
window.SpaceSuite?.ready();
