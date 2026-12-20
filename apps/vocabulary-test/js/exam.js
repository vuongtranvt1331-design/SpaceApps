(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const student = document.documentElement.dataset.suiteModule === 'vocabulary-test';
  const tools = window.TestTools;
  const records = window.TestRecords;
  let draftKey, receipt, dueAt=null, expiryCheck;
  const locked=()=>student && dueAt!==null && Date.now()>=dueAt;
  function lockIfDue() {
    if(!locked())return false;
    clearTimeout(expiryCheck);
    $('btnStart').disabled=true;
    $('btnRestartExam').hidden=true;
    $('status').textContent='Đã hết hạn nộp · '+records.displayDue(dueAt);
    if(attempt)tick();
    return true;
  }
  function watchDeadline() {
    clearTimeout(expiryCheck);
    if(dueAt!==null && !lockIfDue())expiryCheck=setTimeout(watchDeadline,Math.min(2147480000,dueAt-Date.now()+1));
  }
  const renderMarks = tools.underline($('questionCard'), $('qMarks'), marks => {
    if (!attempt) return;
    attempt.marks[attempt.index] = marks;
    persist();
  });
  const sizes = [10, 20, 30, 40, 50];
  const letters = 'ABCDEF';
  // Only the subjects listed in Companion can load bundled banks and illustrations.
  // Teacher uploads in Test and the five fixed vocabulary sets keep their existing schema.
  const subjects = new Map([...document.querySelectorAll('#bankSelect option[data-bank]')].map(o => [o.value, o]));
  const assets = '../vocabulary-test/assets/';
  // Keep this original key so in-progress Internet tests survive an app update.
  const storageKey = 'spacesuite:internet-exam:v1:' + (window.SpaceSuite?.profile() || '');
  const sizeButtons = [];
  let bank, groups, attempt, clock, revision = 0, count = 10;
  let currentSource = 'internet', chaptered = false, technical = false;
  let chapterIds = [], selectedChapters = [];
  let chapterLabel = 'Chương';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function imageSource(path) {
    if (typeof path !== 'string') return '';
    if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(path)) return path;
    if (/^(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|gif)$/i.test(path)) return assets + path;
    return '';
  }
  function answerKeys(q) {
    const value = q.correctAnswers ?? q.correctAnswer;
    return Array.isArray(value) ? value : [value];
  }
  // A checked set has one canonical order, independent of the order of the clicks.
  const expected = q => technical ? answerKeys(q).slice().sort().join('') : q.correctAnswer;
  const keysFor = q => letters.slice(0, q.options.length);
  function validate(data, extended = false) {
    if (!Array.isArray(data?.questions) || !data.questions.length) throw Error('Cần có danh sách questions chứa ít nhất một câu.');
    const minutes = data.durationMinutes;
    if (minutes !== undefined && (!Number.isFinite(minutes) || minutes <= 0 || minutes > 180)) {
      throw Error('Thời lượng phải lớn hơn 0 và không vượt quá 180 phút.');
    }
    const ids = new Set();
    for (const [i, q] of data.questions.entries()) {
      if (extended && q?.excluded) continue;
      if (extended) {
        if ((!Number.isSafeInteger(q?.sourceId) && !(typeof q?.sourceId === 'string' && q.sourceId.trim())) || ids.has(q.sourceId)) {
          throw Error('Câu ' + (i+1) + ' thiếu mã gốc hoặc trùng mã.');
        }
        ids.add(q.sourceId);
        const answers = answerKeys(q);
        if (typeof q.question !== 'string' || !q.question.trim() || (q.image && !imageSource(q.image)) ||
            !Array.isArray(q.options) || q.options.length < 2 || q.options.length > letters.length ||
            ![...keysFor(q)].every(k => q.options.some(o => o?.key === k &&
              (!o.image || imageSource(o.image)) && ((typeof o.text === 'string' && o.text.trim()) || o.image))) ||
            !answers.length || new Set(answers).size !== answers.length ||
            !answers.every(k => [...keysFor(q)].includes(k))) {
          throw Error('Câu ' + (i+1) + ' cần có nội dung, 2–6 lựa chọn liên tiếp từ A và đáp án hợp lệ.');
        }
        continue;
      }
      if (!q || typeof q.question !== 'string' || !q.question.trim() ||
          !Array.isArray(q.options) || q.options.length !== 4 ||
          ![...keysFor(q)].every(k => q.options.some(o => o?.key === k && typeof o.text === 'string' && o.text.trim())) ||
          ![...keysFor(q)].includes(q.correctAnswer)) {
        throw Error('Câu ' + (i + 1) + ' cần có nội dung, 4 lựa chọn A–D và một đáp án hợp lệ.');
      }
    }
    return data;
  }

  // Electrical questions can share a stem but test different formulas or diagrams.
  // A change in the order of identical options alone is still the same exercise.
  function promptKey(q) {
    const text = q.question.normalize('NFC');
    if (!technical) return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const normalized = value => (value || '').normalize('NFC').trim().replace(/\s+/gu,' ');
    const options = q.options.map(o => JSON.stringify([normalized(o.text),o.image])).sort();
    return JSON.stringify([normalized(text), normalized(q.context), q.image, options]);
  }
  function prepareGroups(data, chapters) {
    const byPrompt = new Map();
    for (const q of data.questions) {
      // Filter before grouping, since the same prompt can occur in different chapters.
      if (q.excluded || !chapters.includes(q.chapter)) continue;
      const key = promptKey(q);
      if (!byPrompt.has(key)) byPrompt.set(key, []);
      byPrompt.get(key).push(q);
    }
    return [...byPrompt.values()];
  }

  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  const sample = items => items[Math.floor(Math.random() * items.length)];
  function draw() {
    if (!chaptered) return bank.questions;
    const pool = shuffle(groups.slice()), questions = [];
    // Represent each explicitly selected chapter, then fill from the combined pool.
    if (selectedChapters.length > 1 && selectedChapters.length < chapterIds.length) {
      const order = selectedChapters.length > count ? shuffle(selectedChapters.slice()) : selectedChapters;
      for (const chapter of order) {
        const index = pool.findIndex(variants => variants.some(q => q.chapter === chapter));
        if (questions.length === count) break;
        if (index === -1) continue;
        const [variants] = pool.splice(index, 1);
        questions.push(sample(variants.filter(q => q.chapter === chapter)));
      }
    }
    while (questions.length < count) questions.push(sample(pool.pop()));
    return shuffle(questions);
  }

  function updateAvailability() {
    const insufficient = chaptered && groups.length < count;
    $('btnStart').disabled = insufficient;
    if (!chaptered) return;
    for (const button of sizeButtons) button.disabled = Number(button.value) > groups.length;
    const info = $('chapterInfo');
    info.classList.toggle('warning', insufficient);
    const noun = chapterLabel.toLowerCase();
    info.textContent = selectedChapters.length ? groups.length + ' câu không trùng' +
      (insufficient ? '. Chọn ít câu hơn hoặc thêm ' + noun + '.' : '') : 'Hãy chọn ít nhất một ' + noun + '.';
  }

  function chooseChapters(chapters) {
    selectedChapters = chapterIds.filter(id => chapters.includes(id));
    const all = selectedChapters.length === chapterIds.length;
    for (const button of $('chapterChoices').children) {
      const pressed = button.value === 'all' ? all : !all && selectedChapters.includes(Number(button.value));
      button.setAttribute('aria-pressed', String(pressed));
    }
    groups = prepareGroups(bank, selectedChapters);
    // Short sections still need a usable practice length, even below 10 questions.
    if (technical && groups.length && groups.length < sizes[0]) {
      $('sizeChoices').replaceChildren(sizeButton(groups.length));
      chooseSize(groups.length);
    } else {
      $('sizeChoices').replaceChildren(...sizeButtons);
      if (count < sizes[0]) chooseSize(sizes[0]);
      else updateAvailability();
    }
  }

  function chapterName(id) {
    const title = bank.chapterNames?.[id];
    return chapterLabel + ' ' + id + (title ? ' · ' + title : '');
  }
  function setupChapters() {
    $('chapterLegend').textContent = 'Chọn một hoặc nhiều ' + chapterLabel.toLowerCase();
    $('chapterChoices').classList.toggle('named', chapterIds.some(n => bank.chapterNames?.[n]));
    const all = element('button', 'Tất cả');
    all.type = 'button';
    all.value = 'all';
    all.onclick = () => chooseChapters(chapterIds);
    $('chapterChoices').replaceChildren(all, ...chapterIds.map(id => {
      const b = element('button', bank.chapterNames?.[id] ? chapterName(id) : id);
      b.type = 'button';
      b.value = String(id);
      b.setAttribute('aria-label', chapterName(id));
      b.onclick = () => {
        if (selectedChapters.length === chapterIds.length) chooseChapters([id]);
        else if (selectedChapters.includes(id)) chooseChapters(selectedChapters.filter(n => n !== id));
        else chooseChapters([...selectedChapters, id]);
      };
      return b;
    }));
    chooseChapters(chapterIds);
  }

  const timeChoice = $('durationSelect');
  const customMinutes = $('customMinutes');
  function defaultSeconds() {
    return chaptered ? count * 60 : Math.max(1, Math.round((bank?.durationMinutes ?? 15) * 60));
  }
  function showTimeInput() {
    const manual = timeChoice.value === 'custom';
    $('customTime').hidden = !manual;
    customMinutes.disabled = !manual;
    customMinutes.setCustomValidity('');
  }
  if (!student) {
    timeChoice.onchange = () => {
      showTimeInput();
      if (!customMinutes.disabled) {
        if (!customMinutes.value) customMinutes.value = Math.ceil(defaultSeconds() / 60);
        customMinutes.focus();
        customMinutes.select();
      }
    };
    customMinutes.oninput = () => customMinutes.setCustomValidity('');
    customMinutes.oninvalid = () => customMinutes.setCustomValidity('Nhập số phút nguyên từ 1 đến 180.');
  }
  function chooseSize(size) {
    count = size;
    if (!student) for (const b of $('sizeChoices').children) b.setAttribute('aria-pressed', String(Number(b.value) === count));
    if (!bank) return;
    updateAvailability();
    const seconds = defaultSeconds();
    $('timeValue').textContent = (student ? '' : 'Mặc định · ') + (seconds % 60 ? format(seconds) : (seconds / 60) + ' phút');
  }
  function sizeButton(n) {
    const b = element('button', n);
    b.type = 'button';
    b.value = String(n);
    b.setAttribute('aria-label', n + ' câu');
    b.onclick = () => chooseSize(n);
    return b;
  }
  if (!student) for (const n of sizes) {
    const b = sizeButton(n);
    $('sizeChoices').append(b);
    sizeButtons.push(b);
  }
  chooseSize(count);

  function configure(data, source) {
    const subject = subjects.get(source);
    const extended = !!subject && source !== 'internet';
    validate(data, extended);
    const eligible = subject ? data.questions.filter(q => !q.excluded) : data.questions;
    const ids = subject ? [...new Set(eligible.map(q => q.chapter))].sort((a,b) => a-b) : [];
    if (subject && (!ids.length || ids.some(id => !Number.isInteger(id) || id < 1))) {
      throw Error('Ngân hàng thiếu thông tin chương.');
    }
    currentSource = source;
    chaptered = !!subject;
    technical = extended;
    bank = data;
    chapterIds = ids;
    chapterLabel = data.chapterLabel || 'Chương';
    if (!student) $('bankSelect').value = source;
    $('examCodeDisplay').textContent = subject?.textContent || data.testTitle || data.testCode || 'Đề tự chọn';
    $('examCodeDisplay').classList.toggle('long-title', technical && $('examCodeDisplay').textContent.length > 28);
    if (chaptered) setupChapters();
    if (source === 'internet') {
      $('examCodeDisplay').replaceChildren('Internet & ', element('span', 'Thương mại'), ' ', element('span', 'điện tử'));
    }
    $('bankInfo').textContent = chaptered ? (technical ? eligible : data.questions).length + ' câu hỏi  ·  ' +
      chapterIds.length + ' ' + chapterLabel.toLowerCase() : data.questions.length + ' câu hỏi';
    if (student) {
      $('btnStart').hidden = false;
      $('setupTitle').textContent = 'Đề đã sẵn sàng';
      $('btnStart').textContent = 'Bắt đầu làm bài';
    } else {
      $('chapters').hidden = !chaptered;
      $('sizes').hidden = !chaptered;
    }
    if (!student) {
      timeChoice.disabled = false;
      timeChoice.value = 'auto';
      customMinutes.value = '';
      showTimeInput();
    }
    $('rules').textContent = (chaptered ? 'Đề được rút ngẫu nhiên, không lặp câu. ' : 'Chọn một đáp án cho mỗi câu. ') +
      (technical && eligible.some(q => answerKeys(q).length > 1) ? 'Câu nhiều đáp án chỉ có điểm khi chọn đúng và đủ. ' : '') +
      'Bài tự nộp khi hết giờ. Câu bỏ trống không được điểm.';
    $('btnRestartExam').textContent = chaptered ? 'Tạo đề mới' : 'Làm lại';
    $('status').textContent = '';
    if (!student) $('retry').hidden = true;
    chooseSize(count);
  }
  async function load(source, resume = false, file = null) {
    const id = ++revision;
    $('btnStart').disabled = true;
    if (!student) $('chapters').disabled = $('sizes').disabled = true;
    if (!student) $('retry').hidden = true;
    $('status').textContent = 'Đang tải đề…';
    try {
      let data;
      if (file) {
        data = validate(file.quiz || JSON.parse(await file.text()));
        if (id !== revision) return;
        $('assignmentMessage').textContent = file.name;
        draftKey = file.draftKey;
        receipt = file.receipt;
        dueAt=data.deadline===undefined?null:Date.parse(data.deadline);
        if(dueAt!==null && !Number.isFinite(dueAt))throw Error('Hạn nộp không hợp lệ.');
      } else {
        const slug = subjects.get(source)?.dataset.bank;
        const response = await fetch(assets + (slug || 'vocabulary_test_bank') + '.json');
        if (!response.ok) throw Error('Không tải được ngân hàng câu hỏi.');
        const json = await response.json();
        data = slug ? json : json.sets[Number(source)];
      }
      if (id !== revision) return;
      configure(data, source);
      if (student) {
        if(dueAt!==null)$('rules').textContent='Hạn nộp · '+records.displayDue(dueAt)+'. Bài tự nộp khi hết giờ hoặc đến hạn.';
        resumeFile();
        watchDeadline();
      }
      else if (resume && !$('setup').hidden) restore();
    } catch (err) {
      if (id !== revision) return;
      $('status').textContent = err instanceof SyntaxError ? 'Tệp JSON không hợp lệ.' : 'Không mở được đề. ' + err.message;
      if (!student) $('bankSelect').value = bank ? currentSource : source;
      if (bank) updateAvailability();
      if (!student) $('retry').hidden = Boolean(bank);
      if (!student && !bank) $('bankInfo').textContent = 'Chưa tải được ngân hàng câu hỏi';
    } finally {
      if (!student && id === revision) $('chapters').disabled = $('sizes').disabled = false;
    }
  }

  function show(id, focus) {
    for (const section of ['setup', 'exam', 'results']) $(section).hidden = section !== id;
    $('examActions').hidden = id !== 'exam';
    $(focus).focus({preventScroll:true});
    window.scrollTo(0, 0);
  }
  // Keep only the student's work. Reopening the same file supplies the questions and the time limit.
  function resumeFile() {
    if (!draftKey) return;
    const prior=records.submission(draftKey);
    if (prior) {
      $('subject').textContent=prior.title;
      attempt={questions:bank.questions,answers:prior.details.map(q=>q.answer||null),seconds:prior.limit};
      submit(prior);
      return;
    }
    let saved;
    try { saved = JSON.parse(localStorage.getItem(draftKey)); } catch { return; }
    if (!saved || !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= bank.questions.length ||
        !Array.isArray(saved.answers) || saved.answers.length !== bank.questions.length ||
        !saved.answers.every((a,i) => a === null || [...keysFor(bank.questions[i])].includes(a)) ||
        !Array.isArray(saved.flags) || saved.flags.length !== bank.questions.length ||
        !saved.flags.every(f => typeof f === 'boolean') || !Number.isSafeInteger(saved.started) ||
        saved.started < 1 || saved.started > Date.now()) return;
    const {index, answers, flags} = saved;
    const marks = bank.questions.map((_,i) => Array.isArray(saved.marks?.[i]) ? saved.marks[i].filter(Number.isInteger) : []);
    start({index, answers, flags, marks, ...records.timing(defaultSeconds(),saved,dueAt)});
  }
  function persist() {
    if (student) {
      if (!attempt) return;
      const {attemptId, started, answers, flags, marks, index, leaves, away} = attempt;
      const correct=attempt.questions.filter((q,i)=>answers[i]===q.correctAnswer).length;
      records.checkpoint(attempt,{paperId:bank.testCode||'',title:$('subject').textContent,kind:'Trắc nghiệm',
        correct,filled:answers.filter(Boolean).length,keyed:answers.length,answers,grade:Math.round(1000*correct/answers.length)/100});
      try {
        if (!draftKey) throw Error();
        localStorage.setItem(draftKey,JSON.stringify({attemptId, started, answers, flags, marks, index, leaves, away}));
        $('draftWarning').hidden = true;
      } catch { $('draftWarning').hidden = false; }
      return;
    }
    if (!chaptered) return;
    try {
      const {questions, answers, flags, index, deadline, minutes, chapters, marks} = attempt;
      sessionStorage.setItem(storageKey, JSON.stringify({source:currentSource, ids: questions.map(q => q.sourceId), answers, flags, index, deadline, minutes, chapters, marks}));
    } catch { /* Practice also works with browser storage disabled. */ }
  }
  function savedPractice() {
    try { return JSON.parse(sessionStorage.getItem(storageKey)); } catch { return null; }
  }
  function validSelection(q, value) {
    if (value === null) return true;
    if (!value || typeof value !== 'string') return false;
    if (expected(q).length === 1) return [...keysFor(q)].includes(value);
    return [...keysFor(q)].filter(k => value.includes(k)).join('') === value;
  }
  function restore() {
    const saved = savedPractice();
    if (!saved || !chaptered || (saved.source ?? 'internet') !== currentSource) return;
    // Older attempts used one minute per question and saved only the deadline.
    const {ids, answers, flags, deadline, index, minutes = null, chapters = chapterIds} = saved;
    if (!Array.isArray(ids) || (!sizes.includes(ids.length) && !(technical && ids.length > 0 && ids.length < sizes[0])) ||
        !Array.isArray(chapters) || !chapters.length || chapters.length > chapterIds.length ||
        new Set(chapters).size !== chapters.length || chapters.some(id => !chapterIds.includes(id)) ||
        !Number.isInteger(index) || index < 0 || index >= ids.length ||
        !Array.isArray(answers) || answers.length !== ids.length ||
        !Array.isArray(flags) || flags.length !== ids.length || flags.some(v => typeof v !== 'boolean') ||
        (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 180)) ||
        !Number.isFinite(deadline) || deadline > Date.now() + (minutes ?? ids.length) * 60000) return;
    const questions = ids.map(id => bank.questions.find(q => q.sourceId === id && !q.excluded));
    if (!questions.every((q,i) => q && chapters.includes(q.chapter) && validSelection(q,answers[i])) ||
        new Set(questions.map(promptKey)).size !== questions.length ||
        (ids.length < sizes[0] && prepareGroups(bank,chapters).length !== ids.length)) return;
    chooseChapters(chapters);
    chooseSize(ids.length);
    if (minutes !== null) {
      timeChoice.value = String(minutes);
      if (!timeChoice.value) {
        timeChoice.value = 'custom';
        customMinutes.value = minutes;
        showTimeInput();
      }
    }
    start({questions, answers, flags, deadline, index, marks: Array.isArray(saved.marks) ? saved.marks : []});
  }
  function start(saved) {
    if(student && records.submission(draftKey)){resumeFile();return;}
    if (!saved && lockIfDue())return;
    if (chaptered && groups.length < count) return;
    const questions = saved?.questions || draw();
    const minutes = student || timeChoice.value === 'auto' ? null :
      timeChoice.value === 'custom' ? customMinutes.valueAsNumber : Number(timeChoice.value);
    const seconds = minutes === null ? defaultSeconds() : minutes * 60;
    attempt = {
      questions, minutes, seconds, marks: [], chapters: selectedChapters, deadline: Date.now() + seconds * 1000, index: 0,
      answers: Array(questions.length).fill(null), flags: Array(questions.length).fill(false), ...saved
    };
    if (student) {
      if (!saved) Object.assign(attempt,records.timing(seconds,null,dueAt));
      records.remember(draftKey,attempt);
      attempt.deadline = records.endsAt(attempt);
    }
    $('subject').textContent = $('examCodeDisplay').textContent +
      (chaptered && selectedChapters.length < chapterIds.length ? ' · ' + chapterLabel + ' ' + selectedChapters.join(', ') : '');
    $('reviewListContainer').replaceChildren();
    render();
    show('exam', 'qPromptText');
    clearInterval(clock);
    clock = setInterval(tick, 500);
    if (student) records.begin(attempt, persist, tick);
    tick();
  }
  const remaining = () => Math.max(0, Math.ceil((attempt.deadline - Date.now()) / 1000));
  const format = tools.time;
  function tick() {
    if (!attempt) return;
    const left = remaining();
    $('timerDigits').textContent = format(left);
    $('timerBox').classList.toggle('warning', left <= 60);
    if (!left) submit();
    return left;
  }

  function addImage(target, item, alt, lazy = false) {
    if (!technical || !item.image) return;
    const img = element('img', '', 'question-illustration');
    img.alt = item.imageAlt || alt;
    if (lazy) img.loading = 'lazy';
    img.onerror = () => img.replaceWith(element('span', 'Không tải được hình. Hãy kiểm tra kết nối và tải lại đề.', 'warning'));
    img.src = imageSource(item.image);
    target.append(img);
  }

  function render() {
    const {index, questions} = attempt;
    const q = questions[index];
    $('qNumberTag').textContent = 'Câu ' + (index + 1) + '/' + questions.length;
    $('qTopicTag').textContent = chaptered ? chapterName(q.chapter) : [q.cefr, q.topic].filter(Boolean).join(' · ');
    $('qPromptText').textContent = q.question;
    $('qContextBox').hidden = !q.context;
    $('qContextBox').textContent = q.context || '';
    const keys = keysFor(q);
    if (!student) {
      $('qFigure').replaceChildren();
      $('qFigure').hidden = !technical || !q.image;
      addImage($('qFigure'), q, 'Hình minh họa câu ' + (index + 1));
      const multiple = expected(q).length > 1;
      $('qMultiple').hidden = !multiple;
      $('optionsGrid').setAttribute('aria-label', multiple ? 'Chọn tất cả đáp án đúng' : 'Chọn một đáp án');
      $('choiceKeys').textContent = 'Nhấn A–' + keys.at(-1) + ' hoặc 1–' + keys.length + ' để chọn đáp án. Dùng ← → để chuyển câu.';
    }
    $('optionsGrid').replaceChildren(...[...keys].map(key => {
      const b = element('button', '', 'option');
      const option = q.options.find(o => o.key === key);
      b.value = key;
      const text = element('span', option.text || '');
      text.setAttribute('data-markable','');
      b.append(element('span', key, 'key'), text);
      // Only markable text is rebuilt by the underline tool. Keep the image outside it.
      addImage(b, option, 'Hình cho đáp án ' + key);
      b.onclick = () => select(key);
      return b;
    }));
    renderMarks(attempt.marks[index]);
    $('btnPrevQ').disabled = index === 0;
    if (student) $('btnNextQ').hidden = index + 1 === questions.length;
    $('nextText').textContent = index + 1 === questions.length ? 'Nộp bài' : 'Câu tiếp';
    updateSheet();
  }

  function updateSheet() {
    const {questions, answers, index, flags} = attempt;
    const done = answers.filter(Boolean).length;
    $('answeredRatioText').textContent = done + '/' + questions.length;
    $('progress').max = questions.length;
    $('progress').value = done;
    $('btnFlagQuestion').setAttribute('aria-pressed', String(flags[index]));
    for (const b of $('optionsGrid').children) b.setAttribute('aria-pressed', String(!!answers[index]?.includes(b.value)));
    tools.palette($('paletteGrid'),questions.map((_,i)=>({answer:answers[i],flag:flags[i],current:i===index})),go);
    persist();
  }
  function select(key) {
    if (!tick()) return;
    const {questions,answers,index} = attempt;
    const q = questions[index];
    if (!keysFor(q).includes(key)) return;
    if (expected(q).length === 1) answers[index] = key;
    else {
      const selected = new Set(answers[index] || '');
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
      answers[index] = [...selected].sort().join('') || null;
    }
    updateSheet();
  }
  function go(i) {
    if (!tick() || i < 0 || i >= attempt.questions.length) return;
    attempt.index = i;
    render();
    $('qPromptText').focus({preventScroll:true});
    window.scrollTo(0, 0);
  }
  function confirmSubmit() {
    if (!tick()) return;
    const left = attempt.answers.filter(a => !a).length;
    const flagged = attempt.flags.filter(Boolean).length;
    $('submitWarningMsg').textContent = (left ? 'Bạn còn ' + left + ' câu chưa trả lời. Mỗi câu bỏ trống được 0 điểm.' : 'Bạn đã trả lời tất cả các câu.') +
      (flagged ? ' Có ' + flagged + ' câu được đánh dấu.' : '');
    $('submitModal').showModal();
  }

  function review(q, i, choice) {
    const correctKeys = expected(q);
    const right = choice === correctKeys;
    const row = element('details', '', right ? 'right' : 'missed');
    const summary = element('summary', '');
    summary.append(element('span', right ? 'Đúng' : choice ? 'Sai' : 'Bỏ trống'), document.createTextNode(' ' + (i + 1) + '. ' + q.question));
    row.append(summary);
    if (q.context) row.append(element('p', q.context));
    addImage(row, q, 'Hình minh họa câu ' + (i + 1), true);
    for (const option of q.options) {
      const {key, text} = option;
      const correct = correctKeys.includes(key), picked = choice?.includes(key);
      const info = [correct && 'Đáp án đúng', picked && 'Bạn chọn'].filter(Boolean).join(' · ');
      const line = element('p', key + '. ' + (text || ''), correct ? 'correct' : picked ? 'wrong' : '');
      addImage(line, option, 'Hình cho đáp án ' + key, true);
      if (info) line.append(element('strong', info));
      row.append(line);
    }
    if (q.explanation) row.append(element('p', q.explanation, 'note'));
    if (chaptered) row.append(element('p', ['Câu gốc ' + q.sourceId, q.page && 'Trang ' + q.page, chapterName(q.chapter)].filter(Boolean).join(' · '), 'note'));
    return row;
  }

  function submit(prior=null) {
    if (!attempt) return;
    clearInterval(clock);
    if ($('submitModal').open) $('submitModal').close();
    if (student && $('hwMapDialog').open) $('hwMapDialog').close();
    if (chaptered) {
      try { sessionStorage.removeItem(storageKey); } catch {}
    }
    const {questions, answers, seconds} = attempt;
    const left = prior?!prior.timeout:remaining();
    const total = questions.length;
    const skipped = answers.filter(a => !a).length;
    const correct = questions.filter((q, i) => expected(q) === answers[i]).length;
    $('grade').textContent = (10 * correct / total).toLocaleString('vi-VN', {maximumFractionDigits:2});
    $('resultSubject').textContent = $('subject').textContent;
    $('resultFeedbackText').textContent = (left ? '' : 'Hết giờ. Bài đã tự nộp. ') + 'Bạn trả lời đúng ' + correct + '/' + total + ' câu.';
    $('resScoreVal').textContent = correct;
    $('resWrongVal').textContent = total - correct - skipped;
    $('resUnansweredVal').textContent = skipped;
    if (student) {
      const row = prior || records.complete(attempt, {
        itemKey:draftKey,receipt,
        title:$('subject').textContent, kind:'Trắc nghiệm', total, keyed:total, filled:total-skipped,
        correct, grade:Math.round(1000*correct/total)/100, paperId:String(bank.testCode||'').slice(0,100),
        details:questions.map((q,i)=>({type:'choice',answer:answers[i]||'',expected:q.correctAnswer,right:q.correctAnswer===answers[i]}))
      });
      $('resultRecord').textContent = prior?records.summary(prior):row.message;
      $('btnStart').hidden=$('btnStart').disabled=$('btnRestartExam').hidden=true;
      $('draftWarning').hidden = true;
      $('resTimeVal').textContent = format(row.elapsed);
      if (draftKey) try { localStorage.removeItem(draftKey); } catch { /* storage disabled */ }
    } else $('resTimeVal').textContent = format(seconds - left);
    $('missedOnly').checked = false;
    $('allCorrect').hidden = true;
    $('reviewListContainer').replaceChildren(...questions.map((q, i) => review(q, i, answers[i])));
    attempt = null;
    show('results', 'resultTitle');
    if(student)lockIfDue();
  }

  if (student) {
    const defaults = ['setupTitle','examCodeDisplay','bankInfo','timeValue','rules','status']
      .map(id => [$(id), $(id).textContent]);
    document.addEventListener('test:reset', () => {
      revision++;
      clearTimeout(expiryCheck);
      bank = draftKey = dueAt = null;
      $('btnRestartExam').hidden=true;
      $('btnStart').disabled = $('btnStart').hidden = true;
      for (const [node, text] of defaults) node.textContent = text;
    });
    document.addEventListener('test:quiz-file', e => load('custom',false,e.detail));
  } else {
    $('bankSelect').onchange = e => load(e.target.value);
    $('retry').onclick = () => load($('bankSelect').value, true);
  }
  $('examSettings').onsubmit = e => {
    e.preventDefault();
    if (!$('btnStart').disabled) start();
  };
  if (!student)$('btnRestartExam').onclick = () => start();
  $('btnSetup').onclick = () => {
    if(student)document.dispatchEvent(new Event('test:reset'));
    show('setup','setupTitle');
  };
  $('btnPrevQ').onclick = () => go(attempt.index - 1);
  $('btnNextQ').onclick = () => attempt.index + 1 === attempt.questions.length ? confirmSubmit() : go(attempt.index + 1);
  $('btnFlagQuestion').onclick = () => {
    if (!tick()) return;
    attempt.flags[attempt.index] = !attempt.flags[attempt.index];
    updateSheet();
  };
  $('btnOpenSubmitModal').onclick = confirmSubmit;
  $('btnCancelSubmit').onclick = () => $('submitModal').close();
  $('btnConfirmFinalSubmit').onclick = () => submit();
  $('missedOnly').onchange = e => {
    const list = $('reviewListContainer');
    for (const row of list.querySelectorAll('.right')) row.hidden = e.target.checked;
    $('allCorrect').hidden = !e.target.checked || Boolean(list.querySelector('.missed'));
  };
  window.addEventListener('keydown', e => {
    if (!attempt || $('submitModal').open || (student && $('hwMapDialog').open) || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const key = e.key.toUpperCase();
    const keys = keysFor(attempt.questions[attempt.index]);
    if (key.length === 1 && keys.includes(key)) {
      if (!e.repeat) select(key);
    } else if (/^[1-6]$/.test(key) && Number(key) <= keys.length) {
      if (!e.repeat) select(keys[Number(key)-1]);
    }
    else if (e.key === 'ArrowLeft') go(attempt.index - 1);
    else if (e.key === 'ArrowRight') go(attempt.index + 1);
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', tick);
  if (!student) {
    const source = savedPractice()?.source;
    load(subjects.has(source) ? source : 'internet', true).finally(() => window.SpaceSuite?.ready());
  }
})();
