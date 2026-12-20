// Keep the draft in memory. Only the normalized snapshot shown in the dialog can be issued.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const packet = window.FamilyPacket;
  const attendance = {unknown:'Chưa ghi nhận',present:'Có mặt',on_time:'Đúng giờ',late:'Đi muộn',absent:'Vắng',excused:'Nghỉ có phép',makeup:'Học bù',cancelled:'Nghỉ buổi'};
  const taught = {true:'Đã dạy',false:'Chưa dạy'};
  const wasTaught = s => s.taught ?? !['absent','excused','cancelled'].includes(s.attendance);
  const skills = {listening:'Nghe',speaking:'Nói',reading:'Đọc',writing:'Viết'};
  const support = {unknown:'Chưa ghi nhận',independent:'Tự làm',hint:'Có gợi ý',guided:'Có hướng dẫn'};
  const result = {pending:'Chưa chấm',graded:'Đã chấm',practice:'Luyện tập',missing:'Thiếu bài'};
  const homework = {unknown:'Chưa ghi nhận',not_assigned:'Chưa giao',complete:'Hoàn thành',partial:'Hoàn thành một phần',
    incomplete:'Chưa hoàn thành',missing:'Thiếu',not_submitted:'Chưa nộp'};
  const stages = {planned:'Dự kiến',learning:'Đang luyện',supported:'Đạt khi có hỗ trợ',independent:'Đạt độc lập'};
  const focus = {'':'Chưa ghi nhận',1:'1 · Thường xuyên cần hỗ trợ',2:'2 · Đôi lúc cần nhắc',3:'3 · Tập trung ổn định',4:'4 · Chủ động thực hiện và tự kiểm tra'};
  const explicitTeaching = new WeakSet();
  let draft, selected, snapshot, dirty = false, sealing = false, revision = 0;

  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  function tell(message, error = false) {
    $('status').textContent = message;
    $('status').classList.toggle('error',error);
    if (message) $('status').scrollIntoView({block:'nearest'});
  }
  if (location.protocol !== 'file:' && !['localhost','127.0.0.1','[::1]'].includes(location.hostname)) {
    tell('Hãy mở bản ngoại tuyến của công cụ trên máy giáo viên.',true);
    return;
  }
  if (!packet || !window.crypto?.subtle) {
    tell('Thiếu bộ đọc Family hoặc trình duyệt chưa hỗ trợ mã hóa. Giữ nguyên thư mục công cụ và mở lại bằng trình duyệt mới.',true);
    return;
  }
  function forgetLink() {
    revision++;
    if(!$('delivery').hidden)tell('');
    $('delivery').hidden=true;
    $('deliveryTitle').textContent=$('reportLink').value=$('copyStatus').textContent='';
  }
  $('dismissLink').onclick=forgetLink;
  $('copyLink').onclick=async()=>{
    const field=$('reportLink'), version=revision;
    if($('delivery').hidden || !field.value)return;
    try {
      await navigator.clipboard.writeText(field.value);
      if(version===revision)$('copyStatus').textContent='Đã sao chép đường dẫn. Hãy gửi mã mở riêng.';
    } catch {
      if(version!==revision)return;
      field.focus();
      field.select();
      $('copyStatus').textContent='Đã chọn đường dẫn. Dùng lệnh Sao chép của thiết bị.';
    }
  };
  function change(value = true) {
    dirty = value;
    $('saveState').textContent = (dirty ? 'Chưa lưu · ' : '') + 'Bản nháp chưa mã hóa. Chỉ lưu trên máy riêng.';
    if (dirty) {forgetLink();tell('');}
  }
  function button(label, action, id, cls) {
    const b = el('button',label,cls);
    b.type = 'button';
    if (id) b.id = id;
    b.onclick = action;
    return b;
  }
  function heading(label, extra) {
    const row = el('div',null,'row between');
    row.append(el('h3',label));
    if (extra) row.append(extra);
    return row;
  }
  function remove(label, action) {
    return button(label,()=>{
      if (!confirm(label + ' khỏi bản đang sửa?')) return;
      action();
      change();
      render();
    },null,'remove');
  }
  function fields(container, prefix, object, specs) {
    for (const [key,label,kind='text',wide=false] of specs) {
      const list = typeof kind === 'object';
      const multi = kind === 'area';
      const integer = kind === 'integer' || kind === 'count';
      const numeric = kind === 'number' || integer || kind === focus;
      const wrapper = el('label',label,'field'+(wide||multi?' wide':''));
      const control = el(list?'select':multi?'textarea':'input');
      control.name = prefix+'.'+key;
      if (list) {
        for (const [v,t] of Object.entries(kind)) control.add(new Option(t,v));
      } else if (multi) control.rows = object[key]?.length>175?5:2;
      else {
        control.type = numeric?'number':kind;
        if (numeric) {
          control.min = kind==='integer'?'1':'0';
          control.step = integer?'1':'any';
        }
      }
      control.value = object[key] ?? (kind===homework?'unknown':'');
      control.required = label.endsWith('*');
      control.addEventListener(list?'change':'input',()=>{
        object[key] = kind===taught ? control.value==='true' :
          numeric ? (control.value==='' ? null : Number(control.value)) : control.value;
        if(key==='taught')explicitTeaching.add(object);
        if(key==='attendance' && prefix==='session' && (!explicitTeaching.has(object)||object.attendance==='cancelled')) {
          object.taught=wasTaught({attendance:control.value});
          $('editor').elements.namedItem('session.taught').value=String(object.taught);
        }
        change();
        if (object===selected && ['date','number','slot','topic','unit','attendance'].includes(key)) showList();
      });
      wrapper.append(control);
      container.append(wrapper);
    }
  }
  const dateLabel = value => value ? value.split('-').reverse().join('/') : '';
  const join = values => values.filter(v=>v!==null && v!==undefined && v!=='').join(' · ');
  const sessionLabel = s => join([dateLabel(s.date)||'Chưa có ngày',s.number?'Buổi '+s.number:'',s.slot]);
  function latest(sessions) {
    const byTime = new Intl.Collator('vi',{numeric:true});
    return sessions.slice().sort((a,b)=>b.date.localeCompare(a.date) ||
      byTime.compare(b.slot,a.slot) || (b.number||0)-(a.number||0));
  }
  function addSession() {
    selected = {id:crypto.randomUUID(),date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date()),
      number:null,slot:'',attendance:'unknown',taught:true,unit:'',topic:'',previousHomework:'',homeworkStatus:'unknown',vocabulary:'',
      wordsLearned:null,wordsAssigned:null,
      blocks:[],comment:'',focus:null,focusNote:'',homework:'',due:'',next:'',assessments:[]};
    draft.sessions.unshift(selected);
    change();
    render();
  }
  function showList() {
    const host = $('sessionChooser');
    host.replaceChildren();
    for (const s of latest(draft.sessions)) {
      const b = button(sessionLabel(s),()=>{selected=s;render()});
      b.append(el('small',join([s.unit,s.topic])||attendance[s.attendance]));
      b.setAttribute('aria-pressed',String(selected===s));
      host.append(b);
    }
  }
  function collection(label, list, create, draw, id, addText) {
    const section = el('section',null,'stack sub');
    const append = button('+ '+addText,()=>{
      list.push(create());
      change();
      render();
      const cards = $('detail').querySelectorAll('.'+id);
      cards[cards.length-1].querySelector('input,select,textarea')?.focus();
    },id);
    section.append(heading(label+' ('+list.length+')',append));
    list.forEach((item,i)=>{
      const box = el('div',null,'stack entry '+id);
      box.append(heading(addText+' '+(i+1),remove('Xóa '+addText.toLowerCase()+' '+(i+1),()=>list.splice(i,1))));
      const grid = el('div',null,'fields');
      box.append(grid);
      draw(grid,item,i);
      section.append(box);
    });
    $('detail').append(section);
  }
  function renderSession(s) {
    const host = $('detail');
    if (!s) {
      host.append(el('p','Chọn Thêm ca học để bắt đầu ghi nhận.'));
      return;
    }
    host.append(heading('Ghi nhận buổi học',remove('Xóa ca này',()=>{
      draft.sessions.splice(draft.sessions.indexOf(s),1);
      for (const milestone of draft.milestones) milestone.sessionIds=milestone.sessionIds.filter(id=>id!==s.id);
      selected=latest(draft.sessions)[0];
    })));
    const core = el('div',null,'fields');
    fields(core,'session',s,[
      ['date','Ngày học *','date'],['slot','Khung giờ'],['number','Buổi số','integer'],['attendance','Điểm danh',attendance],
      ['taught','Trạng thái ca học',taught,true],['unit','Bài / Unit'],['topic','Chủ đề'],
      ['homeworkStatus','Mức hoàn thành bài tập cũ',homework,true],['previousHomework','Nhận xét bài tập cũ','area'],
      ['wordsLearned','Số từ đã học','count'],['wordsAssigned','Số từ được giao','integer'],['vocabulary','Nhận xét từ vựng','area']
    ]);
    host.append(core);
    collection('Nội dung đã học',s.blocks,()=>({title:'',detail:''}),(grid,b,i)=>{
      fields(grid,'blocks.'+i,b,[['title','Tên hoạt động','text',true],['detail','Kết quả và mức tiếp thu','area']]);
    },'addBlock','Hoạt động');
    collection('Kết quả từng bài',s.assessments,()=>({skill:'listening',label:'',group:'',level:'',support:'unknown',
      status:'pending',score:null,max:null,observation:'',correction:'',followUp:'',evidence:''}),(grid,a,i)=>{
      fields(grid,'assessments.'+i,a,[
        ['skill','Kỹ năng',skills],['label','Tên bài hoặc tiêu chí'],['group','Nhóm bài tương đương'],['level','Độ khó'],
        ['support','Mức hỗ trợ',support],['status','Trạng thái',result],['score','Điểm đạt','number'],['max','Điểm tối đa','number'],
        ['observation','Điểm mạnh hoặc lỗi cụ thể','area'],['evidence','Minh chứng được phép chia sẻ','area'],
        ['correction','Cách thầy cô đã chữa','area'],['followUp','Kết quả hoặc kế hoạch kiểm tra lại','area']
      ]);
      grid.append(el('small','Chỉ nhóm các bài cùng dạng và điều kiện. Để trống điểm nếu chưa chấm. Với bài thiếu, chỉ ghi 0 khi đã hết hạn và có quy định tính 0.','wide'));
    },'addAssessment','Đầu điểm');
    const final = el('div',null,'fields sub');
    fields(final,'session',s,[
      ['focus','Mức tập trung',focus,true],['focusNote','Hành vi quan sát được','area'],['comment','Nhận xét gửi gia đình','area'],
      ['homework','Bài tập mới','area'],['due','Hạn nộp hoặc buổi chữa','text',true],['next','Mục tiêu buổi tới','area']
    ]);
    host.append(final);
  }
  function addGoal() {
    draft.milestones.push({title:'',status:'planned',date:'',detail:'',sessionIds:[]});
    change();
    render();
    $('detail').querySelectorAll('input[name$=".title"]')[draft.milestones.length-1].focus();
  }
  function renderGoals() {
    const host = $('detail');
    host.append(el('h2','Lộ trình và thành tựu'),el('small','Để xác nhận Đạt độc lập, chọn ít nhất hai ca học có minh chứng con tự làm được trên bài mới.'));
    if (!draft.milestones.length) host.append(el('p','Chọn Thêm mục tiêu để theo dõi kỹ năng con đang rèn luyện.'));
    draft.milestones.forEach((m,i)=>{
      const card = el('section',null,'stack entry');
      card.append(heading('Mục tiêu '+(i+1),remove('Xóa mục tiêu '+(i+1),()=>draft.milestones.splice(i,1))));
      const grid = el('div',null,'fields');
      fields(grid,'milestones.'+i,m,[
        ['title','Mục tiêu *','text',true],['status','Giai đoạn',stages],['date','Ngày ghi nhận','date'],['detail','Mô tả và minh chứng','area']
      ]);
      card.append(grid);
      if (draft.sessions.length) {
        const links = el('details');
        const summary = el('summary','Ca học liên quan ('+m.sessionIds.length+')');
        links.append(summary);
        for (const s of latest(draft.sessions)) {
          const label = el('label',null,'check');
          const check = el('input');
          check.type='checkbox';
          check.checked=m.sessionIds.includes(s.id);
          check.onchange=()=>{
            if (check.checked) m.sessionIds.push(s.id);
            else m.sessionIds=m.sessionIds.filter(id=>id!==s.id);
            summary.textContent='Ca học liên quan ('+m.sessionIds.length+')';
            change();
          };
          label.append(check,el('span',join([sessionLabel(s),s.topic])));
          links.append(label);
        }
        card.append(links);
      }
      host.append(card);
    });
  }
  function render(goals = $('byGoal').getAttribute('aria-pressed')==='true') {
    forgetLink();
    $('bySession').setAttribute('aria-pressed',String(!goals));
    $('byGoal').setAttribute('aria-pressed',String(goals));
    $('lessonList').hidden=goals;
    $('goalList').hidden=!goals;
    $('detail').replaceChildren();
    if (goals) renderGoals();
    else {showList();renderSession(selected)}
  }
  function begin(value, fresh) {
    draft=value;
    for(const s of draft.sessions) {
      s.taught=wasTaught(s);
      explicitTeaching.add(s);
    }
    selected=latest(draft.sessions)[0];
    $('intro').hidden=true;
    $('editor').hidden=false;
    $('actions').hidden=false;
    const profile=$('studentFields');
    profile.replaceChildren();
    fields(profile,'student',draft.student,[
      ['name','Họ và tên *'],['id','Mã học sinh *'],['course','Khóa học'],['level','Trình độ'],
      ['totalSessions','Tổng số buổi','integer'],['priorSessions','Số buổi đã học trước bàn giao (đã xác nhận)','count'],
      ['dailyWordGoal','Mục tiêu số từ mỗi ngày','integer'],['goal','Mục tiêu khóa học']
    ]);
    tell('');
    render(false);
    if(fresh)addSession();
    change(fresh);
    if(fresh)profile.querySelector('input').focus();
  }
  function verified() {
    if (!$('editor').reportValidity())return;
    const clean=packet.normalize(draft);
    clean.sessions=latest(clean.sessions);
    return clean;
  }
  function save(value, suffix) {
    const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'});
    const link=el('a');
    link.href=URL.createObjectURL(blob);
    link.download='Family-'+new Date().toISOString().replace(/[^0-9]/g,'')+suffix;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  function describe(rows) {
    const list=el('dl');
    for(const [label,text] of rows) {
      if(text!==null && text!==undefined && text!=='')list.append(el('dt',label),el('dd',text));
    }
    return list;
  }
  function preview(report) {
    forgetLink();
    const {student,sessions,milestones}=report;
    const host=$('previewContent');
    host.replaceChildren(el('p','Kiểm tra toàn bộ các ca cũ và mới trong bản nháp cá nhân. Xóa mọi tên hoặc thông tin của học sinh khác và ghi chú nội bộ trước khi duyệt.','tip'),el('h2',student.name),describe([
      ['Mã học sinh',student.id],['Khóa học',student.course],['Trình độ',student.level],['Mục tiêu',student.goal],
      ['Tổng số buổi',student.totalSessions],['Đã học trước bàn giao',student.priorSessions],
      ['Mục tiêu từ/ngày',student.dailyWordGoal],['Số ca trong báo cáo',sessions.length]
    ]));
    if(student.priorRecords?.length) {
      host.append(el('h3','Điểm danh trước bàn giao','sub'),
        el('small','Các buổi này đã nằm trong tổng số buổi trước bàn giao.'),
        describe(student.priorRecords.map(r=>['Buổi '+r.number,
          join([attendance[r.attendance]||attendance.unknown,'Bài tập cũ – '+(homework[r.homeworkStatus]||homework.unknown)])])));
    }
    for(const s of sessions) {
      host.append(el('h3',sessionLabel(s),'sub'),describe([
        ['Điểm danh',attendance[s.attendance]],['Tình trạng ca',taught[wasTaught(s)]],['Bài học',s.unit],['Chủ đề',s.topic],
        ['Mức hoàn thành bài cũ',homework[s.homeworkStatus??'unknown']],['Bài cũ',s.previousHomework],
        ['Số từ đã học',s.wordsLearned],['Số từ được giao',s.wordsAssigned],
        ['Từ vựng',s.vocabulary],...s.blocks.map(b=>[b.title||'Hoạt động',b.detail||'—']),
        ['Tập trung',focus[s.focus??'']],['Quan sát',s.focusNote],['Nhận xét',s.comment],
        ['Bài mới',s.homework],['Hạn nộp',s.due],['Buổi tới',s.next]
      ]));
      for(const a of s.assessments) {
        const card=el('div',null,'stack entry');
        card.append(el('h3',join([skills[a.skill],a.label])),describe([
          ['Trạng thái',result[a.status]],['Điểm',a.score],['Tối đa',a.max],['Hỗ trợ',support[a.support]],
          ['Nhóm bài',a.group],['Độ khó',a.level],['Quan sát',a.observation],['Minh chứng',a.evidence],
          ['Cách chữa',a.correction],['Kiểm tra lại',a.followUp]
        ]));
        host.append(card);
      }
    }
    for(const m of milestones) {
      const refs=sessions.filter(s=>m.sessionIds.includes(s.id)).map(sessionLabel);
      host.append(el('h3',m.title,'sub'),describe([
        ['Giai đoạn',stages[m.status]],['Ngày',dateLabel(m.date)],['Chi tiết',m.detail],['Ca liên quan',refs.join(', ')]
      ]));
    }
    $('approvalLabel').textContent='Tôi duyệt toàn bộ nội dung trên cho phụ huynh của '+student.name+' ('+student.id+').';
    $('reportCode').textContent=packet.newCode();
    $('approve').checked=$('codeSaved').checked=false;
    $('issue').disabled=true;
    $('issueStatus').textContent='';
    snapshot=report;
    $('review').showModal();
    $('review').scrollTop=0;
  }
  function canReplace() {
    return !dirty || confirm('Các thay đổi chưa được lưu. Vẫn thay bản nháp đang mở?');
  }
  $('newDraft').disabled=$('openDraft').disabled=false;
  $('newDraft').onclick=()=>{
    if(canReplace())begin({format:'space-family-v1',student:{id:'',name:'',course:'',level:'',goal:'',totalSessions:null,priorSessions:null,dailyWordGoal:null},sessions:[],milestones:[]},true);
  };
  $('openDraft').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    forgetLink();
    $('newDraft').disabled=$('openDraft').disabled=true;
    try {
      if(file.size>8*1024*1024)throw Error('Tệp vượt quá 8 MB. Hãy chọn bản nháp của một học sinh.');
      const data=JSON.parse(await file.text());
      if(data?.format!=='space-family-v1')throw Error('Cần tệp .draft.json của một học sinh.');
      const clean=packet.normalize(data);
      if(canReplace())begin(clean,false);
    } catch(error) { tell(error instanceof SyntaxError?'Tệp không phải JSON hợp lệ.':error.message,true); }
    finally { $('newDraft').disabled=$('openDraft').disabled=false; }
  };
  $('editor').onsubmit=e=>e.preventDefault();
  $('bySession').onclick=()=>render(false);
  $('byGoal').onclick=()=>render(true);
  $('addSession').onclick=addSession;
  $('addMilestone').onclick=addGoal;
  $('saveDraft').onclick=()=>{
    try {
      const clean=verified();
      if(!clean)return;
      save(clean,'.draft.json');
      change(false);
      tell('Đã yêu cầu tải bản nháp chưa mã hóa. Giữ tệp này trên máy giáo viên.');
    } catch(error) { tell(error.message,true); }
  };
  $('preview').onclick=()=>{
    try {
      const clean=verified();
      if(!clean)return;
      if(!clean.sessions.length)throw Error('Hãy thêm ít nhất một buổi học trước khi duyệt.');
      preview(clean);
    } catch(error) { tell(error.message,true); }
  };
  const confirmed=()=>snapshot && $('approve').checked && $('codeSaved').checked;
  $('approve').onchange=$('codeSaved').onchange=()=>{ $('issue').disabled=sealing || !confirmed(); };
  $('closePreview').onclick=()=>$('review').close();
  $('review').oncancel=e=>{if(sealing)e.preventDefault()};
  $('review').onclose=()=>{
    snapshot=null;
    $('previewContent').replaceChildren();
    $('reportCode').textContent=$('approvalLabel').textContent='';
    $('approve').checked=$('codeSaved').checked=false;
    $('issue').disabled=true;
  };
  $('issue').onclick=async()=>{
    if(!confirmed() || sealing || !$('review').open)return;
    const locked=['issue','closePreview','approve','codeSaved'];
    sealing=true;
    locked.forEach(id=>$(id).disabled=true);
    try {
      const report=snapshot, version=revision;
      const encrypted=await packet.seal(report,$('reportCode').textContent,{compact:true});
      if(version!==revision || !confirmed() || !$('review').open)return;
      save(encrypted,'.family.json');
      // The same sealed envelope is used twice. The separate code is never passed to toLink.
      let url='';
      try { url=await packet.toLink(encrypted); } catch { /* The downloaded file remains usable. */ }
      if(version!==revision || !confirmed() || !$('review').open)return;
      $('review').close();
      if(url) {
        $('deliveryTitle').textContent='Báo cáo của '+report.student.name+' ('+report.student.id+')';
        $('reportLink').value=url;
        $('delivery').hidden=false;
        tell('Đã tạo đường dẫn riêng và yêu cầu tải tệp .family.json.');
        $('copyLink').focus();
      } else {
        tell('Chưa tạo được đường dẫn. Hãy dùng tệp .family.json vừa tải và gửi riêng mã mở cho đúng gia đình.');
      }
    } catch(error) { $('issueStatus').textContent=error.message; }
    finally {
      sealing=false;
      locked.forEach(id=>$(id).disabled=false);
      $('issue').disabled=!confirmed() || !$('review').open;
    }
  };
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
})();
