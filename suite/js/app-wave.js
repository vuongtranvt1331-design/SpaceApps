(() => {
  'use strict';
  const files = new URL('../wave/', document.currentScript.src);
  const shuffle = list => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  // One navigation, no user identifiers. A blocked session store just gives a fresh wave.
  const key = 'space-wave:' + files.pathname;
  function pickIcons() {
    try {
      const handoff = JSON.parse(sessionStorage.getItem(key));
      if (handoff) sessionStorage.removeItem(key);
      if (handoff?.path === location.pathname && Date.now() - handoff.start < 8000 &&
          Array.isArray(handoff.icons) && handoff.icons.length === 5 &&
          handoff.icons.every(name => /^(lexicalspace|companion|test|grammar|dictation|sky|word|space|poker)$/.test(name))) {
        return handoff;
      }
    } catch { /* Storage is optional. */ }
    const games = shuffle(['grammar', 'dictation', 'sky', 'word', 'space', 'poker']);
    return {icons: shuffle(['lexicalspace', 'companion', 'test', ...games.slice(0, 2)])};
  }
  const {icons: picks, start} = pickIcons();
  for (const wave of document.querySelectorAll('[data-app-wave]')) {
    if (start) wave.style.setProperty('--elapsed', Math.max(0, Date.now() - start) + 'ms');
    wave.replaceChildren(...picks.map((name, i) => {
      const icon = document.createElement('img');
      icon.alt = '';
      icon.fetchPriority = 'high';
      icon.addEventListener('error', () => { icon.style.visibility = 'hidden'; }, {once: true});
      icon.width = icon.height = 52;
      icon.src = new URL(name + '.webp', files).href;
      icon.style.setProperty('--step', i);
      return icon;
    }));
  }
  // Keep the same artwork while the hub's launch cue plays and navigation starts.
  const first = document.getElementById('space-loader');
  if (first && document.documentElement.dataset.suiteModule === 'arcade') {
    const template = first.cloneNode(true);
    window.SpaceWave = Object.freeze({
      show(name, href) {
        try {
          sessionStorage.setItem(key, JSON.stringify({icons: picks, start: Date.now(), path: new URL(href).pathname}));
        } catch { /* Navigation also works without storage. */ }
        const overlay = template.cloneNode(true);
        overlay.removeAttribute('id');
        overlay.setAttribute('aria-label', 'Đang mở ' + name);
        document.body.append(overlay);
        return overlay;
      }
    });
  }
})();
