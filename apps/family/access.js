import './packet.js';

// Parent access is possession of a per-report link or file and a separately delivered
// code. No student directory, name lookup, uploads or automatic profile linkage.
const cacheKey='space-family:locked:v1';
const maxBytes=6*1024*1024;
function remembered(){
  try{return localStorage.getItem(cacheKey)}catch{return null}
}
export function mountAccess(host,render) {
  const trigger=document.createElement('button');
  trigger.id='openFamily';
  trigger.type='button';
  trigger.textContent='Mở báo cáo';
  const lock=document.createElement('button');
  lock.id='lockFamily';lock.type='button';lock.textContent='Khóa';lock.hidden=true;
  const dialog=document.createElement('dialog');
  dialog.id='familyGate';
  dialog.setAttribute('aria-labelledby','familyGateTitle');
  // Fixed UI only. Untrusted file contents never become markup.
  dialog.innerHTML=`
    <form autocomplete="off">
      <div class="fg-title"><h2 id="familyGateTitle">Mở báo cáo của con</h2>
        <button type="button" aria-label="Đóng" id="fgClose">×</button></div>
      <p id="fgHelp">Chọn tệp <b>.family.json</b> thầy cô gửi và nhập mã đã nhận riêng. Báo cáo được mở trên thiết bị này.</p>
      <p id="fgLink" hidden>Nhập mã thầy cô gửi riêng để xem báo cáo. Bạn không cần tài khoản LexicalSpace.</p>
      <div id="fgSaved" hidden><span>Đã lưu một tệp được mã hóa.</span> <button type="button" id="fgForget">Xóa tệp đã lưu</button></div>
      <label class="fg-file" id="fgDrop"><span id="fgPrompt">Chọn tệp hoặc thả tệp vào đây</span>
        <input id="fgFile" type="file" accept=".json,application/json" aria-label="Chọn tệp báo cáo">
      </label>
      <label for="fgCode">Mã mở báo cáo</label>
      <input id="fgCode" type="password" maxlength="300" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Mã do thầy cô cung cấp" required>
      <label class="fg-choice" id="fgRemember"><input type="checkbox" id="fgKeep"> Ghi nhớ tệp đã mã hóa trên máy riêng</label>
      <div id="fgError" role="alert"></div>
      <button type="submit" id="fgSubmit">Mở báo cáo</button>
    </form>`;
  const css=document.createElement('style');
  css.textContent=`
    #familyAccess {display:flex;align-items:center;gap:6px}
    #familyAccess button,#familyGate button {cursor:pointer;font:inherit;font-weight:650;border:0}
    #familyAccess button {padding:8px 12px;min-height:38px;border-radius:10px;background:#126457;color:#fff;font-size:13px;white-space:nowrap}
    #familyAccess #lockFamily {background:#e5f1eb;color:#12594f}
    #familyGate,#familyGate * {box-sizing:border-box}
    #familyGate {color:#173934;background:#fffefa;padding:22px;border:1px solid #ccd9d1;border-radius:19px;width:min(430px,94vw);max-height:92dvh;overflow:auto;box-shadow:0 16px 70px #122e2452;margin:auto;font-size:14px;line-height:1.48}
    #familyGate::backdrop {background:#0a211c85}
    #familyGate p,#familyGate h2 {margin:0}
    #familyGate h2 {font-size:19px;letter-spacing:-.3px}
    #familyGate form {display:grid;gap:12px;min-width:0;grid-template-columns:minmax(0,1fr)}
    #familyGate .fg-title,#familyGate #fgSaved:not([hidden]) {display:flex;justify-content:space-between;gap:10px;align-items:center}
    #fgSaved {background:#eef5ef;padding:10px;border-radius:8px}
    #familyGate #fgForget,#familyGate #fgClose {background:transparent;color:#176257;padding:4px;min-height:34px;font-size:13px}
    #familyGate #fgClose {font-size:25px;line-height:1;min-width:34px}
    #familyGate .fg-file {position:relative;display:block;text-align:center;overflow-wrap:anywhere;padding:16px 10px;background:#f3f8f4;color:#12594f;border:1.5px dashed #74a99a;border-radius:10px;font-weight:650}
    #fgFile {position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}
    #familyGate .fg-file:focus-within {outline:2px solid #126457}
    #fgCode {display:block;background:#fff;color:#153c33;min-width:0;width:100%;padding:10px;border:1px solid #9caea4;border-radius:9px;font-size:16px;margin-top:-6px}
    #familyGate .fg-choice {display:flex;align-items:center;gap:8px;font-size:13px}
    #fgKeep {accent-color:#126457;width:17px;height:17px;flex:none}
    #fgError {color:#a3371f;font-weight:550}
    #fgError:empty {display:none}
    #familyGate #fgSubmit {background:#126457;color:white;padding:12px;border-radius:10px}
    #familyGate #fgSubmit:disabled {opacity:.65}
    @media(max-width:440px){#familyAccess button {font-size:12px;padding:7px 9px}}
    @media print {#familyAccess,#familyGate {display:none!important}}
  `;
  host.replaceChildren(trigger,lock);
  document.head.append(css);
  document.body.append(dialog);
  const find=id=>dialog.querySelector('#fg'+id);
  const input=find('File'),code=find('Code'),error=find('Error'),submit=find('Submit'),drop=find('Drop');
  const keep=find('Keep'),saved=find('Saved'),prompt=find('Prompt');
  let active=false, file=null, revision=0, timer, linked=false, linkPacket=null, linkError='';
  function update(){
    saved.hidden=linked||!remembered();
    drop.hidden=find('Help').hidden=find('Remember').hidden=linked;
    find('Link').hidden=!linked;
    code.disabled=submit.disabled=!!linkError;
    keep.checked=!saved.hidden;
    prompt.textContent=file ? file.name : saved.hidden?'Chọn tệp hoặc thả tệp vào đây':'Chọn tệp khác nếu có báo cáo mới';
    error.textContent=linkError;
  }
  function clearDialog(){
    revision++;
    file=null;
    dialog.querySelector('form').reset();
    code.value='';
    input.value='';
    submit.disabled=false;
    prompt.textContent='';
    error.textContent='';
  }
  function close(){
    clearDialog();
    dialog.close();
  }
  function activity(){
    if(!active)return;
    clearTimeout(timer);
    timer=setTimeout(secure,10*60*1000);
  }
  function secure(){
    close();
    clearTimeout(timer);
    if(active){
      active=false;lock.hidden=true;trigger.hidden=false;trigger.textContent='Mở báo cáo';render(null,linked);
    }
  }
  trigger.onclick=()=>{
    clearDialog();update();
    dialog.showModal();
    if(!saved.hidden||linked)code.focus();
  };
  lock.onclick=secure;
  find('Forget').onclick=()=>{
    try {localStorage.removeItem(cacheKey);secure();}
    catch{error.textContent='Không thể xóa tệp. Hãy kiểm tra quyền lưu trữ của trình duyệt.';}
  };
  find('Close').onclick=close;
  dialog.addEventListener('cancel',clearDialog);
  const select=f=>{
    revision++;submit.disabled=false;file=f||null;
    code.value='';update();
    if(file?.size>maxBytes)error.textContent='Tệp vượt quá 6 MB.';
    else if(file)code.focus();
  };
  input.onchange=()=>select(input.files[0]);
  drop.ondragover=e=>e.preventDefault();
  drop.ondrop=e=>{e.preventDefault();select(e.dataTransfer.files[0]);};
  dialog.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const id=++revision,secret=code.value;
    error.textContent='';submit.disabled=true;
    try {
      if(file?.size>maxBytes)throw Error('Tệp vượt quá 6 MB.');
      let packet=linkPacket;
      if(!linked){
        const raw=file?await file.text():remembered();
        if(!raw)throw Error('Vui lòng chọn tệp báo cáo thầy cô đã gửi.');
        try {packet=JSON.parse(raw);}
        catch{throw Error('Không đọc được tệp. Hãy chọn đúng báo cáo Family.');}
      }
      const report=await globalThis.FamilyPacket.open(packet,secret);
      if(id!==revision||!dialog.open)return;
      if(!linked && keep.checked){
        try{
          const {format,salt,iv,data}=packet;
          localStorage.setItem(cacheKey,JSON.stringify({format,salt,iv,data}));
        }catch{keep.checked=false;throw Error('Không thể ghi nhớ tệp. Hãy mở lại mà không chọn ghi nhớ.');}
      }else if(!linked){try{localStorage.removeItem(cacheKey);}catch{/* storage not enabled */}}
      render(report);
      active=true;activity();lock.hidden=false;trigger.hidden=linked;trigger.textContent='Đổi tệp';
      close();
    }catch(e){
      if(id===revision){error.textContent=e.message;code.value='';code.focus();}
    }finally{if(id===revision)submit.disabled=false;}
  };
  function start(){
    secure();
    linkPacket=null;linkError='';
    linked=location.hash.length>1;
    if(linked){
      try {linkPacket=globalThis.FamilyPacket.fromHash(location.hash);}
      catch(e){linkError=e.message;}
    }
    render(null,linked);
    if(linked)trigger.click();
  }
  window.addEventListener('hashchange',start);
  window.addEventListener('pagehide',secure);
  window.addEventListener('pageshow',e=>{if(e.persisted)start();});
  for(const type of ['pointerdown','keydown','scroll'])window.addEventListener(type,activity,{passive:true,capture:true});
  start();
}
