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
  window.TestResultSync={eligible,send};
})();
