// The browser can submit one new result per attempt. Browsing the collection requires admin access.
(() => {
  const endpoint='https://firestore.googleapis.com/v1/projects/home-page-d6c39/databases/(default)/documents';
  const text = s => ({stringValue:s});
  const number = n => ({integerValue:String(n)});
  const bool = b => ({booleanValue:b});
  const date = ms => ({timestampValue:new Date(ms).toISOString()});
  const eligible = name => !!name?.trim() && !['guest','khách'].includes(name.trim().toLowerCase());
  // This write-only marker contains no account or answers. A successful check can
  // keep an open slot open, but cannot reverse a confirmed submission.
  async function slot(username,itemKey,submitted=false) {
    if (!eligible(username) || !itemKey)return 'ok';
    if (!navigator.onLine || !window.crypto?.subtle)return 'offline';
    const raw=new TextEncoder().encode(JSON.stringify([username,itemKey]));
    const hash=await window.crypto.subtle.digest('SHA-256',raw);
    const id=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),9500);
    try {
      const response=await fetch(endpoint+'/test_receipts_v1/'+id,{
        method:'PATCH',credentials:'omit',signal:controller.signal,keepalive:true,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:{submitted:bool(submitted)}})
      });
      return response.ok?'ok':response.status===403?'locked':'offline';
    }catch{return 'offline';}
    finally{clearTimeout(timer);}
  }
  async function send(username,row) {
    if (!eligible(username) || !/^[a-zA-Z0-9_-]{16,80}$/.test(row.id)) return false;
    const fields = {
      username:text(username), title:text(row.title.slice(0,500)), paperId:text(row.paperId||''), kind:text(row.kind),
      startedAt:date(row.started), completedAt:date(row.finished), elapsedSeconds:number(row.elapsed),
      limitSeconds:number(row.limit), departures:number(row.leaves), returns:number(row.returns), timeout:bool(row.timeout),
      total:number(row.total), answered:number(row.filled), keyed:number(row.keyed), correct:number(row.correct),
      grade:row.grade===null?{nullValue:null}:{doubleValue:row.grade},
      answers:{arrayValue:{values:row.details.map(({type,answer,right},index)=>({mapValue:{fields:{
        number:number(index+1),type:text(type),answer:text(answer),correct:right===null?{nullValue:null}:bool(right)
      }}}))}}
    };
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),12000);
    try {
      const response=await fetch(endpoint+'/test_results_v1?documentId='+encodeURIComponent(row.id),{
        method:'POST',headers:{'Content-Type':'application/json'}, body:JSON.stringify({fields}),
        credentials:'omit',keepalive:JSON.stringify(fields).length<13000,signal:controller.signal
      });
      if (!response.ok && !(response.status===409 && (await response.json()).error?.status==='ALREADY_EXISTS'))return false;
      return (await slot(username,row.receipt||row.itemKey,true))==='ok';
    } catch { return false; }
    finally { clearTimeout(timer); }
  }
  // One private progress document per attempt. The local queue keeps the latest snapshot
  // across disconnections. A submission gets its own immutable result as well.
  function monitor(username) {
    const storageKey='spacesuite:test-pending:v1:'+JSON.stringify(username);
    let queue={}, timer, last='';
    const writing=new Set(), revision=new Map();
    function refresh(){
      try {queue=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};}catch{/* memory only */}
    }
    function persist(){
      try {localStorage.setItem(storageKey,JSON.stringify(queue));}catch{/* memory only */}
    }
    function schedule(ms) {
      if(!timer) timer=setTimeout(()=>{timer=null;flush();},ms);
    }
    function flush(urgent=false) {
      if(!navigator.onLine)return;
      for(const [id,row] of Object.entries(queue)) {
        if(!/^[\w-]{16,80}$/.test(id) || (writing.has(id)&&!urgent))continue;
        writing.add(id);
        void write(id,row).finally(()=>writing.delete(id));
      }
    }
    async function write(id,row) {
      const fields={username:text(username),paperId:text(row.paperId),title:text(row.title),kind:text(row.kind),
        startedAt:date(row.started),updatedAt:date(row.at),limitSeconds:number(row.limit),
        deadline:row.dueAt==null?{nullValue:null}:date(row.dueAt),revision:number(row.rev),
        status:text(row.status),departures:number(row.leaves),returns:number(row.returns),
        total:number(row.answers.length),currentQuestion:number(row.current),answered:number(row.filled),
        correct:number(row.correct),keyed:number(row.keyed),grade:row.grade==null?{nullValue:null}: {doubleValue:row.grade},
        answers:{arrayValue:{values:row.answers.map(text)}}};
      const body=JSON.stringify({fields});
      const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),12000);
      try {
        const r=await fetch(endpoint+'/test_progress_v1/'+encodeURIComponent(id),{
          method:'PATCH',body,credentials:'omit',headers:{'Content-Type':'application/json'},
          keepalive:body.length<14500,signal:controller.signal
        });
        if (r.ok && queue[id]?.rev===row.rev){
          refresh();
          if(queue[id]?.rev===row.rev){delete queue[id];persist();}
        }
      } catch { /* reconnect, or retry in this session */ }
      finally {
        clearTimeout(timeout);
        if(queue[id])schedule(queue[id].rev===row.rev?15000:650);
      }
    }
    function checkpoint(state,data,submitted=false) {
      const id=state.attemptId;
      const status=submitted?'submitted':state.away?'away':'working';
      const row={status,started:state.started,limit:state.limit,dueAt:state.dueAt,
        leaves:state.leaves,returns:state.returns,paperId:String(data.paperId||'').slice(0,100),
        title:data.title.slice(0,500),kind:data.kind,current:1+(state.active??state.index??0),
        correct:data.correct,keyed:data.keyed,filled:data.filled,grade:data.grade,
        answers:data.answers.map(value=>String(value||'').slice(0,240))};
      const signature=id+JSON.stringify(row);
      if (signature===last)return;
      last=signature;
      refresh();
      if(!submitted && queue[id]?.status==='submitted')return;
      const at=Date.now();
      const rev=Math.max(at,(revision.get(id)||0)+1,(queue[id]?.rev||0)+1);
      revision.set(id,rev);
      queue[id]={...row,at,rev};
      persist();
      if(submitted || state.away)flush(true);
      else schedule(650);
    }
    refresh();
    window.addEventListener('online',()=>flush());
    window.addEventListener('storage',e=>{if(e.key===storageKey)refresh();});
    if(Object.keys(queue).length)schedule(700);
    return checkpoint;
  }
  // One stable document per profile and assignment, including re-encoded copies.
  // A later snapshot replaces the pending one, never an immutable submission.
  function packs(username) {
    if(!eligible(username) || !window.crypto?.subtle)return null;
    const key='spacesuite:test-pack-sync:v1:'+JSON.stringify(username);
    const ids=new Map(), latest=new Map(), sending=new Set(), timers=new Map();
    let queue={};
    const unpack=()=>{
      try {queue=JSON.parse(localStorage.getItem(key)||'{}')||{};} catch { /* Memory only. */ }
    };
    const persist=()=>{
      try {localStorage.setItem(key,JSON.stringify(queue));} catch { /* Rebuilt from the shelf on next launch. */ }
    };
    function value(x) {
      if(x===null)return {nullValue:null};
      if(x instanceof Date)return date(x.getTime());
      if(Array.isArray(x))return {arrayValue:{values:x.map(value)}};
      if(typeof x==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,value(v)]))}};
      if(typeof x==='boolean')return bool(x);
      if(typeof x==='number')return Number.isInteger(x)?number(x):{doubleValue:x};
      return text(x);
    }
    function schedule(id,ms) {
      if(timers.has(id))return;
      timers.set(id,setTimeout(()=>{timers.delete(id);void push(id);},ms));
    }
    async function push(id) {
      const pending=queue[id];
      if(!pending || !navigator.onLine || sending.has(id) || !/^[a-f0-9]{64}$/.test(id))return;
      sending.add(id);
      const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
      try {
        const res=await fetch(endpoint+'/test_packs_v1/'+id,{
          method:'PATCH',headers:{'Content-Type':'application/json'},credentials:'omit',
          keepalive:pending.body.length<14500,signal:controller.signal,body:pending.body
        });
        // The server rejects stale summaries from another device that is missing submissions.
        if((res.ok || res.status===403) && queue[id]?.body===pending.body) {
          delete queue[id];
          persist();
        }
      }catch { /* Queue survives a temporary loss of connectivity. */ }
      finally {
        clearTimeout(timer);
        sending.delete(id);
        if(queue[id])schedule(id,queue[id].body===pending.body?30000:300);
      }
    }
    unpack();
    const flush=()=>Object.keys(queue).forEach(id=>void push(id));
    window.addEventListener('online',flush);
    window.addEventListener('storage',e=>{if(e.key===key)unpack();});
    flush();
    return async(identity,book,urgent=false)=>{
      if(!ids.has(identity)){
        ids.set(identity,window.crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity))
          .then(buffer=>Array.from(new Uint8Array(buffer),v=>v.toString(16).padStart(2,'0')).join('')));
      }
      const id=await ids.get(identity);
      const raw=JSON.stringify(book);
      if(latest.get(id)?.raw===raw){
        if(urgent)void push(id);
        return;
      }
      const revision=Math.max(Date.now(),(latest.get(id)?.revision||0)+1,(queue[id]?.revision||0)+1);
      latest.set(id,{raw,revision});
      const fields=value({...book,revision,updatedAt:new Date()}).mapValue.fields;
      queue[id]={revision,body:JSON.stringify({fields})};
      persist();
      if(urgent || book.final || !book.lessons.some(item=>item.activeAttempt))void push(id);
      else schedule(id,800);
    };
  }
  window.TestResultSync={eligible,send,monitor,packs,slot};
})();
