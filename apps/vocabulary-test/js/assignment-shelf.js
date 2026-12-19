import {applyTiming} from './test-time.js';
import {collectPack,cloudPack,packHTML,gradeLabel} from './pack-report.js';
// Test owns its own database. Keep the file on this device, scoped to the active profile.
// Read only small catalogue entries on launch, loading passages and media one lesson at a time.
function storage(win) {
  let connection;
  function connect() {
    if (!connection) connection = new Promise((resolve,reject)=>{
      const request=win.indexedDB.open('SpaceAppsTestAssignments',1);
      request.onupgradeneeded=()=>{
        const db=request.result;
        db.createObjectStore('packs',{keyPath:'key'}).createIndex('owner','owner');
        db.createObjectStore('lessons');
      };
      request.onerror=request.onblocked=()=>reject(Error('Không thể mở bộ nhớ.'));
      request.onsuccess=()=>resolve(request.result);
    });
    return connection;
  }
  async function run(mode,work) {
    const db=await connect();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['packs','lessons'],mode);
      tx.onabort=()=>reject(tx.error);
      try {
        const request=work(tx.objectStore('packs'),tx.objectStore('lessons'));
        tx.oncomplete=()=>resolve(request?.result);
      } catch (err) { tx.abort();reject(err); }
    });
  }
  return {
    saveMeta:pack=>run('readwrite',packs=>packs.put(pack)),
    list:owner=>run('readonly',packs=>packs.index('owner').getAll(owner)),
    cache:(key,value)=>run('readwrite',(_,lessons)=>lessons.put(value,key)),
    get:key=>run('readonly',(_,lessons)=>lessons.get(key)),
    write:(pack,items)=>run('readwrite',(packs,lessons)=>{
      packs.put(pack);
      pack.items.forEach(({key},i)=>lessons.put(items[i],key));
    }),
    remove:pack=>run('readwrite',(packs,lessons)=>{
      packs.delete(pack.key);
      for(const item of pack.items)lessons.delete(item.key);
    })
  };
}
export function createShelf({win,profile,records,launch,finalize,identify,activeKey,draft,report}) {
  const doc=win.document, root=doc.getElementById('assignmentShelf');
  const db=storage(win), catalogue=new Map(), volatile=new Map(), busy=new Set();
  const packSync=win.TestResultSync?.packs?.(profile);
  const node=(tag,cls,value)=>{
    const el=doc.createElement(tag);
    el.className=cls;
    if(value!==undefined) el.textContent=value;
    return el;
  };
  let timer, sequence=0;
  const action=(label,handler,cls='')=>{
    const b=node('button',cls,label);
    b.type='button';
    b.onclick=handler;
    return b;
  };
  async function read(item){
    const data=volatile.get(item.key) || await db.get(item.key);
    if(data && item.receipt)data.receipt=item.receipt;
    return data;
  }
  const findPack=id=>[...catalogue.values()].find(pack=>pack.items.some(item=>item.key===id));
  const summarize=pack=>collectPack(pack,records.history(),draft);
  function update(pack,book=summarize(pack),urgent=false){
    if (packSync) packSync(pack.cloudKey||pack.key,cloudPack(book),urgent);
  }
  async function saveReport(pack) {
    try {
      // Load only one lesson at a time so audio is never included in the result file.
      const prompts=[];
      for(const item of pack.items){
        const data=await read(item);
        const saved=draft(item.key);
        if(saved?.started && !saved.submitted && end(item,saved)<=Date.now() && data && activeKey()!==item.key)
          finalize(data,item.key,saved);
        prompts.push(data?.tracks.flatMap((track,part)=>track.questions.map((q,index)=>({q:q.q,part,index})))||[]);
      }
      render();
      const book=summarize(pack);
      const file=new win.Blob([packHTML(book,prompts)],{type:'text/html;charset=utf-8'});
      const link=node('a','');
      link.download=('Kết quả - '+pack.title+' - '+(profile||'Khách')).replace(/[\\/:*?"<>|]/g,' ').slice(0,148)+'.html';
      link.href=win.URL.createObjectURL(file);
      doc.body.append(link);
      link.click();
      link.remove();
      win.setTimeout(()=>win.URL.revokeObjectURL(link.href),30000);
    } catch {report('Chưa thể tải kết quả. Mở lại tệp đề và thử lại.');}
  }
  async function upgrade(pack) {
    // Recover identifiers for books saved by 44.80. No extra copies of media are needed.
    if (pack.timingVersion===1)return;
    const tracks=[];
    for(const item of pack.items){
      const data=await read(item);
      if(!data)return;
      if(!pack.paperId)pack.paperId=(data.partNumber?data.id?.replace(/-p\d+$/,''):data.id)||'';
      tracks.push(...data.tracks.map(t=>({questions:t.questions.map(({q})=>({q}))})));
      await applyTiming(win,data,draft(item.key));
      await db.cache(item.key,data);
      item.minutes=data.durationMinutes;
      item.keyed=data.keyed;
      item.paperId=data.id||'';
      item.resultTitle=data.title;
    }
    const legacy={skill:pack.skill,id:pack.paperId,tracks};
    pack.cloudKey=(await identify(legacy,null,pack.key)).receipt;
    pack.items.forEach((item,i)=>{item.receipt=pack.cloudKey+':'+i;});
    pack.timingVersion=1;
    await db.saveMeta(pack);
  }
  function expired(item) {
    return item.dueAt!==null && Date.now()>=item.dueAt;
  }
  function end(item,saved) {
    return records.endsAt({started:saved.started,limit:item.minutes*60,dueAt:item.dueAt});
  }
  async function settle(item) {
    if (busy.has(item.key)||activeKey()===item.key) return;
    busy.add(item.key);
    try {
      const lesson=await read(item);
      const saved=draft(item.key);
      if (lesson && saved?.started && !saved.submitted && end(item,saved)<=Date.now() && activeKey()!==item.key)
        finalize(lesson,item.key,saved);
    } catch {report('Chưa thể tự nộp bài đã lưu. Hãy mở lại tệp gốc.');}
    finally { busy.delete(item.key);render(); }
  }
  async function choose(item,button) {
    const token=++sequence;
    try {
      const lesson=await read(item);
      if(token!==sequence || activeKey() || doc.getElementById('setup').hidden)return;
      if(!lesson)throw Error();
      const saved=draft(item.key);
      if(!lesson.timingVersion)await applyTiming(win,lesson,saved);
      if(saved?.started && !saved.submitted && end(item,saved)<=Date.now()) finalize(lesson,item.key,saved);
      if(expired(item)&&!draft(item.key)?.submitted&&!records.submission(item.key)){render();return;}
      if(!saved?.started){
        button.disabled=true;
        try{await records.permit(item.key,lesson.receipt||item.key);}
        catch(error){
          if(button.isConnected) {
            const row=button.closest('li'), info=row.querySelector('.pack-info');
            info.querySelector('.pack-alert')?.remove();
            const note=node('small','pack-alert late',error.message);
            note.setAttribute('role','alert');
            info.append(note);
            button.disabled=false;
          }
          return;
        }
        if(token!==sequence || activeKey() || doc.getElementById('setup').hidden)return;
      }
      launch(lesson,item.key);
    } catch { report('Không mở được bài đã lưu. Hãy thả lại tệp gốc.'); }
  }
  async function remove(pack) {
    if (!win.confirm('Gỡ bộ bài này khỏi danh sách trên máy? Lịch sử và tiến độ vẫn được giữ khi mở lại cùng tệp.')) return;
    try {
      if (!pack.temporary) await db.remove(pack);
      for(const item of pack.items)volatile.delete(item.key);
      catalogue.delete(pack.key);
      render();
    } catch { report('Không gỡ được bộ bài trên thiết bị này.'); }
  }
  function render() {
    win.clearTimeout(timer);
    let next=Infinity;
    const now=Date.now();
    const cards=[];
    for(const pack of [...catalogue.values()].sort((a,b)=>b.created-a.created)){
      const card=node('article','assignment-pack panel');
      const heading=node('div','pack-head');
      const title=node('div','');
      const progress=node('span','pack-count');
      const common=pack.items.every(i=>i.dueAt===pack.items[0].dueAt)?pack.items[0].dueAt:null;
      const due=common==null?'':(common<=now?'Đã hết hạn · ':'Hạn nộp · ')+records.displayDue(common);
      title.append(node('small','pack-kind',pack.skill==='reading'?'READING':'LISTENING'),node('h2','',pack.title));
      if(due)title.append(node('p',common<=now?'pack-date late':'pack-date',due));
      heading.append(title,progress);
      card.append(heading);
      const book=summarize(pack);
      const stats=node('div','pack-summary');
      const display=node('div','pack-scores');
      display.append(node('strong','',(book.final?'Điểm tổng kết':'Điểm tạm tính')+' · '+gradeLabel(book.grade)));
      const info=book.graded?book.correct+'/'+book.graded+' câu đúng':'Chưa có bài được tính điểm';
      display.append(node('small','',info+(book.missed?' · '+book.missed+' bài quá hạn tính 0 điểm':'')));
      stats.append(display,action('Tải kết quả cả bộ',()=>saveReport(pack),'pack-download'));
      card.append(stats);
      let unfinished=false;
      const list=node('ol','pack-list');
      for (const [index,item] of pack.items.entries()){
        const entry=book.rows[index];
        const saved=draft(item.key), submitted=!!saved?.submitted || !!records.submission(item.key);
        const running=!!entry.active;
        const locked=expired(item);
        if (!locked && item.dueAt!=null)next=Math.min(next,item.dueAt);
        if (running) {
          unfinished=true;
          const ends=end(item,saved);
          if (ends>now) next=Math.min(next,ends);
          else if (activeKey()!==item.key && !busy.has(item.key)) {
            if(!item.retryAt || now>=item.retryAt) {
              item.retryAt=now+15000;
              void settle(item);
            } else next=Math.min(next,item.retryAt);
          }
        }
        const row=node('li','pack-row');
        const info=node('div','pack-info');
        const status=entry.label+(entry.grade==null?'':' · '+gradeLabel(entry.grade));
        const tag=node('span','pack-state '+(submitted?'done':locked?'late':running?'running':''),status);
        const count=entry.attempts.length;
        const detail=item.total+' câu · '+item.minutes+' phút'+(count?' · '+count+' lượt nộp':'');
        info.append(node('strong','',item.title),node('small','',detail));
        if (!common && item.dueAt!=null)info.append(node('small',locked?'late':'','Hạn nộp · '+records.displayDue(item.dueAt)));
        if(running && !locked)info.append(node('small','','Tự nộp · '+records.displayDue(end(item,saved))));
        const label=submitted?'Xem kết quả':locked?'Đã khóa':running?'Tiếp tục':'Bắt đầu';
        const go=action(label,()=>choose(item,go),!submitted&&!locked?'primary':'');
        go.dataset.index=index;
        go.disabled=(!submitted && locked) || busy.has(item.key);
        go.setAttribute('aria-label',label+' · '+item.title);
        row.append(node('span','pack-number',String(index+1).padStart(2,'0')),info,tag,go);
        list.append(row);
      }
      progress.textContent=book.done+'/'+pack.items.length+' bài đã nộp · '+book.pct+'%';
      if(!book.rows.some(row=>row.active && row.active.end<=now))update(pack,book);
      card.append(list);
      const foot=node('div','pack-foot');
      foot.append(node('small','',pack.temporary?'Chỉ giữ bộ bài trong lần mở này. Hãy giữ tệp gốc.':
        'Lưu trên thiết bị này · Đồng hồ của mỗi bài chạy từ khi bắt đầu.'));
      if(!unfinished)foot.append(action('Gỡ khỏi danh sách',()=>remove(pack),'pack-remove'));
      card.append(foot);
      cards.push(card);
    }
    root.hidden=!cards.length;
    root.replaceChildren(...cards);
    if(Number.isFinite(next)) timer=win.setTimeout(render,Math.max(1,Math.min(next-Date.now(),2147480000)));
  }
  const ready=db.list(profile).then(async rows=>{
    for(const row of rows){
      try { await upgrade(row); } catch { /* Remaining metadata can still be shown. */ }
      catalogue.set(row.key,row);
    }
    if(rows.length)render();
  }).catch(()=>{ /* Import still works with restricted storage. */ });
  win.addEventListener('pageshow',()=>{if(catalogue.size)render();});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&catalogue.size)render();});
  win.addEventListener('storage',e=>{
    if(e.key?.startsWith('spacesuite:test-item:') && catalogue.size)render();
  });
  return {render,ready,
    changed(id,urgent=false) {
      if(!packSync)return;
      const pack=findPack(id);
      if(pack)update(pack,undefined,urgent);
    },
    download(id) {
      const pack=findPack(id);
      if(!pack)return false;
      void saveReport(pack);
      return true;
    },
    async remember(id,data) {
      if (!id) return;
      try {await db.cache(id,data);} catch { /* With limited storage, re-open the source file. */ }
    },
    async resume(id) {
      const token=sequence;
      try {
        if(!id || !draft(id)?.started || draft(id)?.submitted)return;
        await ready;
        const item=findPack(id)?.items.find(i=>i.key===id);
        const data=item?await read(item):await db.get(id);
        const saved=draft(id);
        if (!data || !saved || saved.submitted || token!==sequence || activeKey() || doc.getElementById('setup').hidden) return;
        if(data.quiz) {
          doc.dispatchEvent(new win.CustomEvent('test:quiz-file',{detail:{...data,draftKey:id}}));
          return;
        }
        if(!data.timingVersion)await applyTiming(win,data,saved);
        if(end({minutes:data.durationMinutes,dueAt:data.dueAt},saved)<=Date.now())finalize(data,id,saved);
        launch(data,id);
      } catch {report('Mở lại đúng tệp đã nhận để tiếp tục lượt đang làm.');}
    },
    cancel(){sequence++;},async add(source,items,identity,current=()=>true) {
    await ready;
    const known=source.receipt && [...catalogue.values()].find(p=>p.cloudKey===source.receipt);
    const groupId=known?.key || identity || JSON.stringify([profile,source.id,source.title]);
    if(catalogue.has(groupId)){
      render();
      root.children[[...catalogue.values()].sort((a,b)=>b.created-a.created).findIndex(p=>p.key===groupId)]?.scrollIntoView({block:'center'});
      return true;
    }
    for (const [i,lesson] of items.entries()) {
      if(!current())return;
      lesson.receipt=source.receipt?source.receipt+':'+i:undefined;
      await applyTiming(win,lesson,draft('spacesuite:test-item:'+groupId+':'+i));
    }
    if(!current())return;
    const pack={key:groupId,cloudKey:source.receipt,timingVersion:1,owner:profile,created:Date.now(),paperId:source.id||'',
      skill:source.skill,title:source.title,items:items.map((item,i)=>({
        key:'spacesuite:test-item:'+groupId+':'+i,
        paperId:item.id||'',resultTitle:item.title,keyed:item.keyed,
        title:source.independent?item.tracks[0].title:source.title,total:item.total,minutes:item.durationMinutes,dueAt:item.dueAt??null
      }))};
    try {
      await db.write(pack,items);
      for(const item of pack.items) volatile.delete(item.key);
    } catch {
      pack.temporary=true;
      pack.items.forEach((item,i)=>volatile.set(item.key,items[i]));
    }
    catalogue.set(pack.key,pack);
    render();
    root.focus({preventScroll:true});
    root.scrollIntoView({block:'start'});
  }};
}
