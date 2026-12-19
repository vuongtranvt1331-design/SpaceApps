import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const read = file => readFile(new URL('../'+file,import.meta.url),'utf8');
const entry = await read('index.html');
const wave = await read('suite/js/app-wave.js');
const sw = await read('service-worker.js');
const cached = new Set(JSON.parse(sw.match(/const CORE=(\[.*?\]);/s)[1]));

test('SpaceApps opens the notebook directly with all layout and icon assets available offline', async()=>{
  const {window:w}=new JSDOM(entry);
  assert.equal(w.document.documentElement.dataset.suiteModule,'lexical');
  assert.equal(w.document.querySelector('#btn-drawer-arcadespace').getAttribute('href'),'./apps/arcade/');
  assert.doesNotMatch(entry,/(cdn\.tailwindcss\.com|unpkg\.com|fonts\.googleapis\.com|location\.replace)/);
  assert.match(await read('css/utilities.css'),/\.hidden\{display:none\}/);
  for (const path of ['css/utilities.css','css/fonts.css','assets/fonts/Phosphor-Bold.woff2','assets/fonts/Phosphor-Fill.woff2','suite/wave/arcade.webp','suite/js/app-wave.js','suite/css/app-wave.css']) assert.ok(cached.has('./'+path),path);
  w.close();
});

test('Arcade wave runs left to right with five distinct local icons at any deployment base', async()=>{
  for(const file of ['index.html','apps/arcade/index.html','apps/grammar/index.html']){
    const {window:w}=new JSDOM(await read(file),{runScripts:'outside-only',url:'https://example.test/SpaceApps/'+file});
    const d=w.document;
    Object.defineProperty(d,'currentScript',{value:d.querySelector('script[src*="app-wave.js"]')});
    assert.ok(d.querySelector('.arcade-splash > img'));
    for(let i=0;i<10;i++){
      w.eval(wave);
      const icons=[...d.querySelectorAll('[data-app-wave] img')];
      assert.equal(icons.length,5);
      assert.equal(new Set(icons.map(icon=>icon.src)).size,5);
      for(const [step,img] of icons.entries()){
        assert.equal(img.style.getPropertyValue('--step'),String(step));
        assert.ok(img.src.startsWith('https://example.test/SpaceApps/suite/wave/'));
        assert.ok(cached.has(new URL(img.src).pathname.replace('/SpaceApps/','./')));
      }
    }
    w.close();
  }
});


test('Hub offers exactly one carousel entry per app without duplicate shortcut buttons', async()=>{
  const {window:w}=new JSDOM(await read('apps/arcade/index.html'));
  const d=w.document;
  assert.equal(d.querySelectorAll('.hub-study-links').length,0);
  const cards=[...d.querySelectorAll('[data-game-tile]')];
  assert.equal(new Set(cards.map(card=>card.dataset.gameName)).size,9);
  for(const name of ['LexicalSpace','Test','Companion']){
    const link=d.querySelector('[data-game-name="'+name+'"] [data-game-launch]');
    assert.ok(link?.querySelector('img'));
    assert.ok(link.getAttribute('href'));
  }
  w.close();
});
