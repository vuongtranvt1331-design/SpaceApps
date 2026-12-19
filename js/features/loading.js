/* The markup and Wave paint first. Each entry point owns its own ready signal. */
(() => {
  'use strict';
  const signals = ['lexicalspace:ready', 'spacesuite:ready', 'spacegame:ready'];
  const previousInert = new Map();
  let root, typing, removal, observer, originalBusy, resolveReveal;
  let mounted = false, finished = false, appReady = false, assetsReady = false;
  const revealed = new Promise(resolve => { resolveReveal = resolve; });

  function lock(element) {
    if (element === root || !(element instanceof HTMLElement) || previousInert.has(element)
        || ['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE'].includes(element.tagName)) return;
    previousInert.set(element, element.inert);
    element.inert = true;
  }
  function blockShortcut(event) {
    if (!event.altKey && !event.ctrlKey && !event.metaKey) event.stopImmediatePropagation();
  }
  function cleanup() {
    clearInterval(typing);
    clearTimeout(window.__spaceLoaderFailsafe);
    observer?.disconnect();
    document.removeEventListener('DOMContentLoaded', mount);
    for (const signal of signals) document.removeEventListener(signal, markReady);
    window.removeEventListener('keydown', blockShortcut, true);
    window.removeEventListener('load', checkAssets);
    for (const [element, value] of previousInert) if (element.isConnected) element.inert = value;
    previousInert.clear();
    if (mounted && document.body) {
      if (originalBusy == null) document.body.removeAttribute('aria-busy');
      else document.body.setAttribute('aria-busy', originalBusy);
    }
  }
  function remove() {
    clearTimeout(removal);
    window.removeEventListener('pagehide', remove);
    if (!finished) { finished = true; cleanup(); }
    root?.remove();
    resolveReveal();
  }
  function finish() {
    if (finished) return;
    finished = true;
    cleanup();
    root ||= document.getElementById('space-loader');
    root?.classList.add('is-ready');
    root?.setAttribute('aria-busy', 'false');
    document.dispatchEvent(new CustomEvent('lexicalspace:interactive'));
    if (!root) { remove(); return; }
    removal = setTimeout(remove, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
  }
  function markReady() {
    appReady = true;
    if (assetsReady) finish();
  }
  function checkAssets() {
    // Never block startup on a broken image, a lazy lesson or a remote leaderboard.
    const images = [...document.images].filter(img => img.loading !== 'lazy' && img.src && img.decode &&
      (root.contains(img) || img.getClientRects().length));
    function showApp() {
      if (finished) return;
      assetsReady = true;
      if (appReady) finish();
    }
    Promise.allSettled(images.map(img => img.decode())).then(() => {
      // Even a fully cached page should paint the splash before the fade starts.
      if (document.hidden || !window.requestAnimationFrame) showApp();
      else requestAnimationFrame(() => requestAnimationFrame(showApp));
    });
  }
  function mount() {
    if (mounted || finished) return;
    root = document.getElementById('space-loader');
    if (!root) { resolveReveal(); return; }
    mounted = true;
    const module = document.documentElement.dataset.suiteModule;
    if (module && module !== 'lexical') window.__spaceLoaderFailsafe = setTimeout(finish, 8000);
    originalBusy = document.body.getAttribute('aria-busy');
    root.setAttribute('aria-busy', 'true');
    document.body.setAttribute('aria-busy', 'true');
    for (const element of document.body.children) lock(element);
    observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) lock(node);
    });
    observer.observe(document.body, {childList: true});
    window.addEventListener('keydown', blockShortcut, true);
    const typed = root.querySelector('[data-loader-text]');
    if (typed) {
      const text = root.dataset.loaderName || 'LexicalSpace';
      let index = 1;
      typed.textContent = text.slice(0, index);
      typing = setInterval(() => {
        typed.textContent = text.slice(0, ++index);
        if (index >= text.length) clearInterval(typing);
      }, 35);
    }
    for (const signal of signals) document.addEventListener(signal, markReady, {once: true});
    window.addEventListener('pagehide', remove, {once: true});
    // Preserve the previous games' window.load requirement as well as their asset signal.
    if (!root.querySelector('[data-app-wave]')) assetsReady = true;
    else if (['sky-dominators', 'quick-drawn', 'poker'].includes(module) && document.readyState !== 'complete')
      window.addEventListener('load', checkAssets, {once: true});
    else checkAssets();
    if (window.__lexicalSpaceReady || window.__spaceSuiteReady || window.__spaceGameReady) markReady();
  }
  window.SpaceLoader = Object.freeze({mount, finish, revealed});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
})();
