import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(process.env.LEXICALSPACE_TEST_MODULES || import.meta.url), { JSDOM } = require('jsdom');
const code = await fs.readFile(new URL('../js/features/loading.js', import.meta.url), 'utf8');
const failsafeCode = await fs.readFile(new URL('../js/features/loading-failsafe.js', import.meta.url), 'utf8');
function fixture(ready = false) {
  const dom = new JSDOM('<body><section id="space-loader"><span data-loader-text></span></section><main><button>App</button></main></body>', { runScripts: 'outside-only' });
  const { window } = dom, timers = [], intervals = [], cleared = [];
  window.__lexicalSpaceReady = ready;
  window.setInterval = (fn, delay) => { intervals.push({ fn, delay }); return 1; }; window.clearInterval = id => cleared.push(id);
  window.setTimeout = (fn, delay) => { timers.push({ fn, delay }); return 2; }; window.clearTimeout = () => {};
  window.eval(code); window.SpaceLoader.mount();
  return { dom, window, timers, intervals, cleared };
}
test('loader starts typing immediately and storage readiness dismisses it without waiting for the text', () => {
  const f = fixture(); let interactive = 0; f.window.document.addEventListener('lexicalspace:interactive', () => interactive++);
  assert.equal(f.window.document.querySelector('[data-loader-text]').textContent, 'L');
  assert.equal(f.intervals[0].delay, 35); assert.equal(f.window.document.querySelector('main').inert, true);
  f.window.document.dispatchEvent(new f.window.CustomEvent('lexicalspace:ready', { detail: { storageReady: true } }));
  assert.equal(f.window.document.getElementById('space-loader').classList.contains('is-ready'), true);
  assert.equal(!!f.window.document.querySelector('main').inert, false); assert.equal(interactive, 1); assert.ok(f.cleared.length);
  assert.equal(f.timers[0].delay, 180); f.timers[0].fn(); assert.equal(f.window.document.getElementById('space-loader'), null); assert.equal(interactive, 1);
  f.dom.window.close();
});
test('readiness that occurs before the loader mounts still dismisses it immediately', () => {
  const f = fixture(true); assert.equal(f.window.document.getElementById('space-loader').classList.contains('is-ready'), true);
  assert.equal(f.timers[0].delay, 180); f.dom.window.close();
});
test('page exit clears startup resources and restores app surfaces', () => {
  const f = fixture(); f.window.dispatchEvent(new f.window.Event('pagehide'));
  assert.equal(f.window.document.getElementById('space-loader'), null); assert.equal(!!f.window.document.querySelector('main').inert, false); assert.ok(f.cleared.length);
  f.dom.window.close();
});
test('the startup failsafe gives an actionable message if the app module never loads', () => {
  const markup = '<body><section id="space-loader"></section><p id="login-status" hidden></p><a id="link-startup-reload" hidden></a></body>';
  for (const [url, message, reloadVisible] of [
    ['https://lexicalspace.example/', /Reload the page/, true],
    ['file:///C:/LexicalSpace/index.html', /local launcher/, false],
  ]) {
    const { window } = new JSDOM(markup, { url, runScripts: 'outside-only' });
    let failStartup;
    window.setTimeout = callback => { failStartup = callback; return 1; };
    window.eval(failsafeCode);
    failStartup();
    assert.equal(window.document.getElementById('space-loader'), null);
    assert.match(window.document.getElementById('login-status').textContent, message);
    assert.equal(window.document.getElementById('link-startup-reload').hidden, !reloadVisible);
    window.close();
  }
});
test('a failed local module is reported before the startup watchdog', () => {
  const markup = '<body><section id="space-loader"></section><p id="login-status" hidden></p>' +
    '<a id="link-startup-reload" hidden></a><script id="lexicalspace-app"></script></body>';
  const { window } = new JSDOM(markup, { url: 'http://127.0.0.1:8780/', runScripts: 'outside-only' });
  window.eval(failsafeCode);
  window.document.getElementById('lexicalspace-app').dispatchEvent(new window.Event('error'));
  assert.equal(window.document.getElementById('space-loader'), null);
  assert.match(window.document.getElementById('login-status').textContent, /required LexicalSpace file could not load/);
  assert.equal(window.document.getElementById('link-startup-reload').hidden, false);
  window.close();
});

test('Wave waits for both the app and its images, and unlocks late controls on decode failure', async t => {
  const {window:w} = new JSDOM('<html data-suite-module="companion"><body><section id="space-loader"><div data-app-wave><img src="wave.webp"></div></section><main></main></body>', {runScripts:'outside-only'});
  t.after(() => w.close());
  const d=w.document;
  let reject;
  d.querySelector('img').decode=()=>new Promise((_,fail)=>{reject=fail});
  w.eval(code);
  w.SpaceLoader.mount();
  d.dispatchEvent(new w.Event('spacesuite:ready'));
  const late=d.createElement('button');
  d.body.append(late);
  await Promise.resolve();
  assert.equal(late.inert,true);
  assert.equal(d.body.getAttribute('aria-busy'),'true');
  reject(Error('offline'));
  await w.SpaceLoader.revealed;
  assert.ok(!late.inert && !d.querySelector('main').inert);
  assert.equal(d.getElementById('space-loader'),null);
  assert.equal(d.body.hasAttribute('aria-busy'),false);
});

test('Game readiness before mounting is latched until local page assets finish',async t=>{
  const {window:w}=new JSDOM('<html data-suite-module="poker"><body><section id="space-loader"><div data-app-wave></div></section><main></main></body>',{runScripts:'outside-only'});
  t.after(()=>w.close());
  const d=w.document;
  w.__spaceGameReady=true;
  w.eval(code);
  w.SpaceLoader.mount();
  assert.equal(d.querySelector('main').inert,true);
  w.dispatchEvent(new w.Event('load'));
  await w.SpaceLoader.revealed;
  assert.equal(d.getElementById('space-loader'),null);
  assert.ok(!d.querySelector('main').inert);
});

test('Lexical watchdog unlocks a stalled image without reporting a storage failure', () => {
  const {window:w}=new JSDOM('<body><section id="space-loader"></section><p hidden id="login-status"></p></body>',{runScripts:'outside-only'});
  let recover, finishes=0;
  w.setTimeout=callback=>{recover=callback;return 1};
  w.__lexicalSpaceReady=true;
  w.SpaceLoader={finish(){finishes++}};
  w.eval(failsafeCode);
  recover();
  assert.equal(finishes,1);
  assert.equal(w.document.querySelector('#login-status').hidden,true);
  w.close();
});
