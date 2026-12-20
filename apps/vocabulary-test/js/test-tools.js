(() => {
  'use strict';
  // One annotation layer for either a single question or a complete listening part.
  function underline(sheet, toolbar, save) {
    const [pen,undo,clear] = toolbar.querySelectorAll('button');
    let tokens = [], keys = [], marks = new Set(), history = [], drag;
    function paint() {
      tokens.forEach((el,i) => el.classList.toggle('marked',marks.has(i)));
      undo.disabled = !history.length;
      clear.disabled = !marks.size;
    }
    function apply(next, remember = true) {
      if (remember) history.push(marks);
      if (history.length > 30) history.shift();
      marks = next;
      paint();
      save([...marks].map(i=>keys[i]));
    }
    pen.onclick = () => {
      const on = sheet.classList.toggle('pen');
      pen.setAttribute('aria-pressed',String(on));
      toolbar.querySelector('small').hidden = !on;
    };
    undo.onclick = () => { if (history.length) apply(history.pop(), false); };
    clear.onclick = () => apply(new Set());
    sheet.addEventListener('click', e => {
      if (sheet.classList.contains('pen') && e.target.closest('.token')) e.stopPropagation();
    }, true);
    function indexAt(e) {
      const token = document.elementFromPoint(e.clientX,e.clientY)?.closest('.token');
      return token && sheet.contains(token) ? Number(token.dataset.index) : null;
    }
    sheet.onpointerdown = e => {
      if (!sheet.classList.contains('pen') || !e.isPrimary || e.button !== 0 || !e.target.matches('.token')) return;
      const start = Number(e.target.dataset.index);
      drag = {id:e.pointerId,start,last:start,erase:marks.has(start)};
      sheet.setPointerCapture(e.pointerId);
    };
    sheet.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const idx = indexAt(e);
      if (idx === null || idx === drag.last) return;
      drag.last = idx;
      paint();
      for (let i=Math.min(drag.start,idx);i<=Math.max(drag.start,idx);i++) tokens[i].classList.toggle('marked',!drag.erase);
    };
    sheet.onpointerup = e => {
      if (drag?.id !== e.pointerId) return;
      const {start,erase} = drag, end = indexAt(e) ?? drag.last;
      drag = null;
      const next = new Set(marks);
      for (let i=Math.min(start,end);i<=Math.max(start,end);i++) erase ? next.delete(i) : next.add(i);
      apply(next);
    };
    sheet.onlostpointercapture = sheet.onpointercancel = () => { if (drag) { drag = null; paint(); } };
    return function render(saved = []) {
      drag = null; tokens = []; keys = []; history = [];
      // Keep saved word positions in the source paper. Extra direction words use
      // separate keys so they cannot shift existing marks on answers or passages.
      let source=0, extra=0;
      for (const field of sheet.querySelectorAll('[data-markable]')) {
        const end=field.hasAttribute('data-source-words') ? source+Number(field.dataset.sourceWords) : Infinity;
        const fragments = document.createDocumentFragment();
        for (const piece of field.textContent.match(/\S+|\s+/gu) || []) {
          if (!piece.trim()) { fragments.append(piece); continue; }
          const part = document.createElement('span');
          part.className = 'token';
          part.dataset.index = tokens.length;
          part.textContent = piece;
          keys.push(source<end ? source++ : --extra);
          tokens.push(part);
          fragments.append(part);
        }
        field.replaceChildren(fragments);
        if (end!==Infinity) source=end;
      }
      const restored=new Set(Array.isArray(saved) ? saved : []);
      marks = new Set();
      keys.forEach((key,i)=>{if(restored.has(key)) marks.add(i);});
      paint();
    };
  }
  // Test uses a single scrolling row. The Companion sidebar retains its grid.
  function reveal(grid) {
    const current=grid.querySelector('[aria-current]');
    if (!current || !grid.clientWidth) return;
    const box=grid.getBoundingClientRect(), chip=current.getBoundingClientRect();
    if (chip.left<box.left+4 || chip.right>box.right-4) {
      const stride=chip.width+parseFloat(getComputedStyle(grid).columnGap);
      const middle=grid.scrollLeft+chip.left-box.left-(box.width-chip.width)/2;
      grid.scrollLeft=Math.round(middle/stride)*stride;
    }
  }
  function fit(strip) {
    if (!strip.clientWidth) return;
    const grid=strip.querySelector('.question-grid');
    const more=strip.querySelector('.open-map');
    // Fit whole numbers in the visible row. Reserve the overview button
    // only for papers that do not fit, including after a window resize.
    const style=getComputedStyle(grid);
    const gap=parseFloat(style.columnGap), pads=parseFloat(style.paddingInlineStart)*2;
    const step=parseFloat(style.getPropertyValue('--chip'))+gap;
    more.hidden=grid.childElementCount*step<=strip.clientWidth-pads+gap;
    const space=grid.clientWidth-pads+gap;
    const visible=Math.max(1,Math.floor(space/step));
    const stride=more.hidden?step:space/visible;
    grid.style.setProperty('--cell',(stride-gap)+'px');
    if (stride>0) grid.scrollLeft=Math.round(grid.scrollLeft/stride)*stride;
    reveal(grid);
  }
  const modal=document.getElementById('hwMapDialog');
  if (modal) {
    const all=document.getElementById('mapChoices');
    for (const strip of document.querySelectorAll('.answer-strip')) {
      const grid=strip.querySelector('.question-grid');
      if (window.ResizeObserver) new ResizeObserver(()=>fit(strip)).observe(strip);
      strip.querySelector('.open-map').onclick=()=>{
        // Mirror only while open, preserving the header's focus and scroll.
        all.replaceChildren(...Array.from(grid.children,button=>{
          const copy=button.cloneNode(true);
          copy.onclick=()=>{ modal.close(); button.click(); };
          return copy;
        }));
        modal.showModal();
        all.querySelector('[aria-current]')?.scrollIntoView?.({block:'nearest'});
      };
    }
    document.getElementById('hwCloseMap').onclick=()=>modal.close();
    modal.onclose=()=>all.replaceChildren();
  }
  function palette(grid, entries, jump) {
    const strip=grid.closest('.answer-strip');
    const resized=grid.children.length !== entries.length;
    const changed=strip && !grid.children[entries.findIndex(item=>item.current)]?.hasAttribute('aria-current');
    if (resized) grid.replaceChildren(...entries.map((_, i) => {
      const btn = document.createElement('button');
      btn.textContent = i+1;
      btn.onclick = () => jump(i);
      return btn;
    }));
    entries.forEach(({answer, flag, current}, i) => {
      const el = grid.children[i];
      el.setAttribute('aria-label','Câu '+(i+1)+(answer?', chọn '+answer:', chưa chọn')+(flag?', đã đánh dấu':''));
      if (current) el.setAttribute('aria-current','step'); else el.removeAttribute('aria-current');
      el.classList.toggle('answered',!!answer);
      el.classList.toggle('flagged',!!flag);
    });
    if (strip && resized) fit(strip);
    else if (changed) reveal(grid);
  }
  const time = seconds => [Math.floor(seconds / 60),seconds % 60].map(v=>String(v).padStart(2,'0')).join(':');
  window.TestTools = {underline,palette,time};
})();
