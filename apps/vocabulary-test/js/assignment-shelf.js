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
export function createShelf({win,profile,records,launch,finalize,activeKey,draft,report}) {
  const doc=win.document, root=doc.getElementById('assignmentShelf');
  const db=storage(win), catalogue=new Map(), volatile=new Map(), busy=new Set();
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
  const read=async item=>volatile.get(item.key) || await db.get(item.key);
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
  async function choose(item) {
    const token=++sequence;
    try {
      const lesson=await read(item);
      if(token!==sequence || activeKey() || doc.getElementById('setup').hidden)return;
      if(!lesson)throw Error();
      const saved=draft(item.key);
      if(saved?.started && !saved.submitted && end(item,saved)<=Date.now()) finalize(lesson,item.key,saved);
      if(expired(item)&&!draft(item.key)?.submitted){render();return;}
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
      let done=0,unfinished=false;
      const list=node('ol','pack-list');
      for (const [index,item] of pack.items.entries()){
        const saved=draft(item.key), submitted=!!saved?.submitted;
        const running=!!saved?.started && !submitted;
        const locked=expired(item);
        if (submitted)done++;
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
        const status=submitted?'Đã nộp':locked?'Đã hết hạn':running?'Đang làm':'Chưa làm';
        const tag=node('span','pack-state '+(submitted?'done':locked?'late':running?'running':''),status);
        const detail=item.total+' câu · '+item.minutes+' phút';
        info.append(node('strong','',item.title),node('small','',detail));
        if (!common && item.dueAt!=null)info.append(node('small',locked?'late':'','Hạn nộp · '+records.displayDue(item.dueAt)));
        if(running && !locked)info.append(node('small','','Tự nộp · '+records.displayDue(end(item,saved))));
        const label=submitted?'Xem kết quả':locked?'Đã khóa':running?'Tiếp tục':'Bắt đầu';
        const go=action(label,()=>choose(item),!submitted&&!locked?'primary':'');
        go.dataset.index=index;
        go.disabled=(!submitted && locked) || busy.has(item.key);
        go.setAttribute('aria-label',label+' · '+item.title);
        row.append(node('span','pack-number',String(index+1).padStart(2,'0')),info,tag,go);
        list.append(row);
      }
      progress.textContent=done+'/'+pack.items.length+' bài đã nộp';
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
  const ready=db.list(profile).then(rows=>{
    for(const row of rows)catalogue.set(row.key,row);
    if(rows.length)render();
  }).catch(()=>{ /* Import still works with restricted storage. */ });
  win.addEventListener('pageshow',()=>{if(catalogue.size)render();});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&catalogue.size)render();});
  win.addEventListener('storage',e=>{
    if(e.key?.startsWith('spacesuite:test-item:') && catalogue.size)render();
  });
  return {render,
    async remember(id,data) {
      if (!id) return;
      try {await db.cache(id,data);} catch { /* With limited storage, re-open the source file. */ }
    },
    async resume(id) {
      const token=sequence;
      try {
        if(!id || !draft(id)?.started || draft(id)?.submitted)return;
        await ready;
        const data=await db.get(id);
        const saved=draft(id);
        if (!data || !saved || saved.submitted || token!==sequence || activeKey() || doc.getElementById('setup').hidden) return;
        if(data.quiz) {
          doc.dispatchEvent(new win.CustomEvent('test:quiz-file',{detail:{...data,draftKey:id}}));
          return;
        }
        if(end({minutes:data.durationMinutes,dueAt:data.dueAt},saved)<=Date.now())finalize(data,id,saved);
        launch(data,id);
      } catch {report('Mở lại đúng tệp đã nhận để tiếp tục lượt đang làm.');}
    },
    cancel(){sequence++;},async add(source,items,identity) {
    await ready;
    const groupId=identity || JSON.stringify([profile,source.id,source.title]);
    const pack={key:groupId,owner:profile,created:Date.now(),
      skill:source.skill,title:source.title,items:items.map((item,i)=>({
        key:'spacesuite:test-item:'+groupId+':'+i,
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
