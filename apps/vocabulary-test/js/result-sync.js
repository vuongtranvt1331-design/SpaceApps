// The browser can submit one new result per attempt. Browsing the collection requires admin access.
(() => {
  const endpoint='https://firestore.googleapis.com/v1/projects/home-page-d6c39/databases/(default)/documents';
  const text = s => ({stringValue:s});
  const number = n => ({integerValue:String(n)});
  const bool = b => ({booleanValue:b});
  const date = ms => ({timestampValue:new Date(ms).toISOString()});
  const eligible = name => !!name?.trim() && !['guest','khách'].includes(name.trim().toLowerCase());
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
      if (response.ok) return true;
      if (response.status===409) return (await response.json()).error?.status==='ALREADY_EXISTS';
      return false;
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
  window.TestResultSync={eligible,send,monitor};
})();
