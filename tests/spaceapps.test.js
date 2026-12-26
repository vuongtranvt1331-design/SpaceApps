import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const read = file => readFile(new URL('../'+file,import.meta.url),'utf8');
const entry = await read('index.html');
const wave = await read('suite/js/app-wave.js');
const sw = await read('service-worker.js');
const cached = new Set(JSON.parse(sw.match(/const CORE=(\[.*?\]);/s)[1]));

test('Home opens SPACE-APP while notebook links retain all layout and icon assets offline', async()=>{
  const {window:w}=new JSDOM(entry);
  assert.equal(w.document.documentElement.dataset.suiteModule,'lexical');
  for (const mark of ['.notebook-symbol', '.notebook-badge']) {
    assert.equal(w.document.querySelector(mark).getAttribute('src'),'./suite/wave/lexicalspace.webp');
  }
  assert.equal(w.document.querySelector('#btn-drawer-arcadespace').getAttribute('href'),'./apps/arcade/');
  assert.doesNotMatch(entry,/(cdn\.tailwindcss\.com|unpkg\.com|fonts\.googleapis\.com)/);
  const route=w.document.querySelector('head script:not([src])').textContent;
  const open=path=>{
    let redirected;
    const href='https://example.test/SpaceApps/'+path;
    const run=new JSDOM('',{url:href,runScripts:'outside-only'}).window;
    run.launch={href,replace:value=>{redirected=value;}};
    run.eval(route.replaceAll('location.', 'window.launch.'));
    run.close();
    return redirected;
  };
  assert.equal(open(''),'https://example.test/SpaceApps/apps/arcade/');
  assert.equal(open('index.html?user=Linh'),'https://example.test/SpaceApps/apps/arcade/?user=Linh');
  assert.equal(open('?app=lexical'),undefined);
  assert.equal(open('?deck=123456&deckId=book'),undefined);
  assert.ok(cached.has('./apps/arcade/index.html'));
  assert.match(await read('css/utilities.css'),/\.hidden\{display:none\}/);
  for (const path of ['css/utilities.css','css/fonts.css','assets/fonts/Phosphor-Bold.woff2','assets/fonts/Phosphor-Fill.woff2','suite/wave/space-app.webp','suite/js/app-wave.js','suite/css/app-wave.css']) assert.ok(cached.has('./'+path),path);
  w.close();
});

test('SPACE-APP owns only the interface language and a single effects slider including legacy mute', {timeout:10000}, async t=>{
  const [html,effects,hub]=await Promise.all(['apps/arcade/index.html','suite/js/effects-volume.js','apps/arcade/js/arcade-2.js'].map(read));
  const {window:w}=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'https://example.test/SpaceApps/apps/arcade/'});
  t.after(()=>w.close());
  const d=w.document, find=selector=>d.querySelector(selector);
  w.matchMedia=()=>({matches:true});
  w.ResizeObserver=class {observe(){}};
  w.lexicalVocabulary={readWords:async()=>[],topicsOf:()=>[]};
  w.eval(effects);
  assert.equal(w.SpaceEffects.gain(),0.20);
  w.localStorage.setItem('arcade_sound_muted','true');
  w.localStorage.setItem('arcade_sound_volume','61');
  w.localStorage.setItem('lexical_learning_language','fr');
  const ready=new Promise(resolve=>{
    w.SpaceSuite={profile:()=>'Guest',href:app=>'../'+app+'/?user=Guest',ready:resolve};
  });
  w.eval(hub);
  await ready;
  assert.doesNotMatch(entry,/id="interface-language"/);
  assert.match(entry,/id="learning-language"/);
  assert.equal(find('#learning-language'),null);
  const release=JSON.parse(await read('suite/release.json'));
  const expectedTime=new Date(release.updatedAt).toLocaleTimeString('vi',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Ho_Chi_Minh'});
  assert.equal(find('[data-settings-dialog] [data-hub-version]').textContent,'v'+release.version);
  assert.equal(find('[data-settings-dialog] time[data-hub-date]').dateTime,release.updatedAt);
  assert.equal(find('[data-hub-date]').textContent,release.date.split('-').reverse().join('/')+' '+expectedTime);
  assert.equal(find('#btnSoundToggle'),null);
  const slider=find('[data-hub-volume]');
  assert.equal(slider.parentElement.textContent.trim(),'');
  assert.equal(slider.getAttribute('aria-label'),'Âm lượng hiệu ứng');
  assert.ok(cached.has('./suite/css/volume-bar.css'));
  assert.equal(slider.value,'0');
  assert.equal(slider.disabled,false);
  find('#interface-language input[value=vi]').click();
  assert.equal(w.localStorage.getItem('lexical_ui_language'),'vi');
  find('#interface-language input[value=zh]').click();
  assert.equal(d.documentElement.lang,'zh-Hans');
  assert.equal(find('[data-updated-label]').textContent,'更新于');
  assert.equal(slider.getAttribute('aria-label'),'音效音量');
  assert.equal(find('[data-hub-date]').dateTime,release.updatedAt);
  assert.equal(w.localStorage.getItem('lexical_learning_language'),'fr');
  assert.equal(w.localStorage.getItem('lexical_ui_language'),'zh');
  for(const value of [27,0,100]){
    slider.value=value;
    slider.dispatchEvent(new w.Event('input'));
    assert.equal(slider.getAttribute('aria-valuetext'),value+'%');
    assert.equal(slider.style.getPropertyValue('--level'),value+'%');
    assert.equal(find('#soundIcon').dataset.commonGameIcon,value ? 'sound-on' : 'sound-off');
    assert.equal(w.localStorage.getItem('arcade_sound_muted'),String(!value));
    assert.equal(w.localStorage.getItem('arcade_sound_volume'),String(value));
    assert.equal(w.SpaceEffects.gain(),value/100*0.20);
  }
});

test('The deck selector stays visible and remembers the topic across all apps', async t=>{
  const [html,script]=await Promise.all(['apps/arcade/index.html','apps/arcade/js/arcade-2.js'].map(read));
  const {window:w}=new JSDOM(html,{runScripts:'outside-only',pretendToBeVisual:true,url:'https://example.test/SpaceApps/apps/arcade/'});
  t.after(()=>w.close());
  const d=w.document, find=selector=>d.querySelector(selector);
  w.matchMedia=()=>({matches:true});
  w.ResizeObserver=class {observe(){}};
  w.localStorage.setItem('arcade_sound_muted','true');
  w.lexicalVocabulary={readWords:async()=>[{topic:'Nature'}],topicsOf:word=>[word.topic]};
  w.SpaceEffects={gain:volume=>volume};
  const ready=new Promise(resolve=>{
    w.SpaceSuite={profile:()=>'Guest',href:app=>'../'+app+'/?user=Guest',ready:resolve};
  });
  w.eval(script);
  await ready;
  const bar=find('.vocabulary-bar'),mode=find('#arcadeVocabModeSelect'),topic=find('#arcadeTopicSelect');
  assert.equal(find('[data-hub-play]').disabled,false);
  const count=d.querySelectorAll('[data-game-tile]').length;
  assert.equal(find('[data-library-count]').textContent,'Ứng dụng 1 / '+count);
  assert.equal(find('#btnPlayTools').href,'https://example.test/SpaceApps/apps/tools/?user=Guest');
  assert.equal(find('#btnPlayFamily').href,'https://example.test/SpaceApps/apps/family/?user=Guest');
  assert.equal(find('[data-game-launch][aria-current="true"]').id,'btnPlayLexical');
  assert.equal(find('[data-hub-play]').getAttribute('aria-label'),'Mở LexicalSpace');
  for (let i=0;i<count;i++) {
    const name=find('.is-selected[data-game-tile]').dataset.gameName;
    const active=['Word Battles','Sky Dominators','Space Dominators','Wild West Poker'].includes(name);
    assert.equal(bar.hidden,false);
    assert.equal(bar.getAttribute('aria-disabled'),String(!active));
    assert.equal(mode.disabled,!active);
    if (name==='Word Battles') {
      assert.equal(topic.disabled,true);
      mode.value='topic';
      mode.dispatchEvent(new w.Event('change'));
      topic.value='Nature';
      topic.dispatchEvent(new w.Event('change'));
    }
    assert.equal(topic.disabled,!active);
    find('[data-game-next]').click();
  }
  assert.equal(topic.value,'Nature');
  assert.equal(topic.disabled,true);
  assert.equal(find('.is-selected[data-game-tile]').dataset.gameName,'LexicalSpace');
  find('[data-game-previous]').click();
  find('[data-game-previous]').click();
  assert.equal(topic.disabled,false);
  assert.equal(topic.value,'Nature');
});

test('SPACE-APP wave runs left to right with five distinct local icons at any deployment base', async()=>{
  const {modules}=JSON.parse(await read('suite/release.json'));
  for (const name of modules) {
    const file = name === 'lexical' ? 'index.html' : 'apps/'+name+'/index.html';
    const {window:w}=new JSDOM(await read(file),{runScripts:'outside-only',url:'https://example.test/SpaceApps/'+file});
    const d=w.document;
    assert.equal(d.body.firstElementChild.id, 'space-loader', file);
    assert.equal(d.querySelectorAll('#space-loader').length, 1);
    assert.equal(d.querySelectorAll('[data-game-logo-loader]').length, 0);
    assert.equal(d.querySelectorAll('script[src*="/features/loading.js"]').length, 1);
    assert.equal(d.querySelector('script[src*="app-wave.js"]').defer, false);
    for(const link of d.head.querySelectorAll('link[rel="stylesheet"]'))
      assert.match(link.href,/suite\/css\/(loader|app-wave)\.css/);
    Object.defineProperty(d,'currentScript',{value:d.querySelector('script[src*="app-wave.js"]')});
    assert.equal(d.querySelector('.arcade-splash > img').src,'https://example.test/SpaceApps/suite/wave/space-app.webp');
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
  assert.equal(new Set(cards.map(card=>card.dataset.gameName)).size,cards.length);
  for(const name of ['LexicalSpace','Test','Companion','Tools','Family']){
    const link=d.querySelector('[data-game-name="'+name+'"] [data-game-launch]');
    assert.ok(link?.querySelector('img'));
    assert.ok(link.getAttribute('href'));
  }
  w.close();
});

test('Learning tiles keep readable captions and transparent WebP covers in the offline build', async()=>{
  const {window:w}=new JSDOM(await read('apps/arcade/index.html'));
  const covers={LexicalSpace:'lexicalspace', Companion:'companion', Test:'vocabulary_test', Tools:'tools', Family:'family'};
  for (const [name,file] of Object.entries(covers)) {
    const card=w.document.querySelector('[data-game-name="'+name+'"]');
    assert.equal(card.querySelector('.game-caption strong').textContent,name);
    const path='assets/logo/'+file+'.webp';
    assert.equal(card.querySelector('img').getAttribute('src'),'./'+path);
    assert.ok(cached.has('./apps/arcade/'+path),name);
    const bytes=await readFile(new URL('../apps/arcade/'+path,import.meta.url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(bytes.includes(Buffer.from('ALPH')),name);
  }
  w.close();
});

test('Family is available offline from the Hub with its own report viewer and icon', async()=>{
  const {modules}=JSON.parse(await read('suite/release.json'));
  assert.ok(modules.includes('family'));
  assert.ok(cached.has('./apps/arcade/assets/logo/family.webp'));
  for(const file of ['index.html','family.css','family.js','access.js','demo.js']){
    assert.ok(cached.has('./apps/family/'+file),file);
  }
});

test('Tools includes its stage and cover on first offline launch without caching development tools', async()=>{
  const {modules}=JSON.parse(await read('suite/release.json'));
  assert.ok(modules.includes('tools'));
  assert.ok(cached.has('./apps/arcade/assets/logo/tools.webp'));
  for(const file of ['index.html','tools.css','picker.js','stage.js','revolver.js','race.js','effects.js','tools.js','assets/west.webp','assets/western.wav']){
    assert.ok(cached.has('./apps/tools/'+file),file);
  }
  assert.ok(![...cached].some(path=>path.startsWith('./tools/')));
});

test('Every app uses the shared launch cue once and has a return cue', async t=>{
  const [html,script]=await Promise.all(['apps/arcade/index.html','apps/arcade/js/arcade-2.js'].map(read));
  const {window:w}=new JSDOM(html,{
    runScripts:'outside-only',pretendToBeVisual:true,url:'https://example.test/SpaceApps/apps/arcade/'
  });
  t.after(()=>w.close());
  const d=w.document, played=[];
  w.matchMedia=()=>({matches:true});
  w.ResizeObserver=class {observe(){}};
  w.HTMLMediaElement.prototype.pause=()=>{};
  w.HTMLMediaElement.prototype.play=async function(){played.push(this.src)};
  w.SpaceEffects={gain:()=>0.1};
  const ready=new Promise(resolve=>{
    w.SpaceSuite={profile:()=>'',href:app=>'../'+app+'/',ready:resolve};
  });
  const links=[...d.querySelectorAll('[data-game-launch]')];
  const pages=links.map(link=>new URL(link.href).pathname.slice('/SpaceApps/'.length)+'index.html');
  w.eval(script);
  await ready;
  for(const [index,link] of links.entries()){
    link.click();
    link.click();
    assert.equal(played.length,index+1,link.dataset.loaderGame);
    assert.ok(played[index].endsWith('/game-open.mp3'));
    w.dispatchEvent(new w.Event('pagehide'));
    const page=new JSDOM(await read(pages[index])).window;
    const doc=page.document;
    assert.ok(doc.querySelector('a[data-menu-hub],a[data-suite-return]'),pages[index]);
    assert.ok(doc.querySelector('script[src*="effects-volume.js"]'),pages[index]);
    const audio=doc.querySelectorAll('script[src*="game-menu-audio.js"]');
    assert.equal(audio.length,1,pages[index]);
    if(['lexicalspace','companion','vocab-test','grammar','tools','family'].includes(link.dataset.loaderGame)){
      assert.ok(audio[0].hasAttribute('data-exit-only'),pages[index]);
    }
    page.close();
  }
  for(const file of ['game-open.mp3','menu-exit.mp3']){
    assert.ok(cached.has('./apps/arcade/assets/audio/'+file));
  }
});

test('Hub hands the five icons to the selected app for one navigation', async t=>{
  const {window:w}=new JSDOM(await read('apps/arcade/index.html'),{
    runScripts:'outside-only',url:'https://example.test/SpaceApps/apps/arcade/'
  });
  t.after(()=>w.close());
  const d=w.document;
  Object.defineProperty(d,'currentScript',{value:d.querySelector('script[src*="app-wave.js"]')});
  w.eval(wave);
  d.querySelector('#space-loader').remove();
  const opening=w.SpaceWave.show('Test',d.querySelector('#btnPlayVocabTest').href);
  const order=()=>[...d.querySelectorAll('.app-wave img')].map(img=>img.src);
  const icons=order();
  assert.equal(icons.length,5);
  w.history.replaceState(null,'','../vocabulary-test/');
  d.documentElement.dataset.suiteModule='vocabulary-test';
  opening.querySelector('.app-wave').replaceChildren();
  w.eval(wave);
  assert.deepEqual(order(),icons);
  assert.match(d.querySelector('.app-wave').style.getPropertyValue('--elapsed'),/^\d+ms$/);
  assert.equal(w.sessionStorage.length,0);
});

test('SPACE-APP and LexicalSpace maintain independent versions with date and hour/minute timestamps', async()=>{
  const pkg=JSON.parse(await read('package.json'));
  const release=JSON.parse(await read('suite/release.json'));
  const lexical=JSON.parse(await read('lexical-release.json'));
  assert.equal(release.version,pkg.version);
  assert.match(release.updatedAt,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
  assert.equal(release.lexicalVersion,lexical.version);
  assert.equal(release.lexicalUpdatedAt,lexical.updatedAt);
  assert.match(lexical.updatedAt,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
  const {window:w}=new JSDOM(entry);
  const versions=[...w.document.querySelectorAll('[data-lexical-version]')];
  const dates=[...w.document.querySelectorAll('time[data-lexical-date]')];
  assert.ok(versions.length>=1);
  assert.ok(dates.length>=1);
  for(const el of versions) assert.equal(el.textContent,'v'+lexical.version);
  for(const el of dates) {
    assert.equal(el.dateTime,lexical.updatedAt);
    assert.match(el.textContent,/\d{2}:\d{2}/);
  }
  w.close();
});
