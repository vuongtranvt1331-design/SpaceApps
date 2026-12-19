// Run node tools/export-tools.mjs <output.html> to distribute one offline, self-contained copy.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const app=new URL('../apps/tools/',import.meta.url);
const get=file=>fs.readFileSync(new URL(file,app),'utf8');
const asset=(file,type)=>'data:'+type+';base64,'+fs.readFileSync(new URL(file,app)).toString('base64');
export function standalone(){
  const logo=asset('../arcade/assets/logo/tools.webp','image/webp');
  const fonts=get('../../css/fonts.css').split('@font-face{font-family:Phosphor')[0]
    .replace(/url\(\.\.\/assets\/fonts\/([^)]+\.woff2)\)/g,(_,name)=>'url('+asset('../../assets/fonts/'+name,'font/woff2')+')');
  const style='/* '+get('../../assets/fonts/Plus-Jakarta-Sans-LICENSE.txt')+' */\n'+get('tools.css')
    .replace('@import url("../../css/fonts.css");',fonts)
    .replace('./assets/west.webp',asset('assets/west.webp','image/webp'));
  const index=get('index.html');
  const head=index.slice(0,index.indexOf('  <link rel="manifest"'));
  const body=index.slice(index.indexOf('  <svg class="symbols"'),index.indexOf('</body>'))
    .replace(/<a [^>]*id="home"[^>]*>.*?<\/a>/,'')
    .replace('../arcade/assets/logo/tools.webp',logo);
  const js=['picker.js','stage.js','revolver.js','race.js','effects.js','tools.js'].map(name=>get(name)
    .replace(/^import .+;$/gm,'').replace(/^export function /gm,'function ')).join('\n').replace('./assets/western.wav',asset('assets/western.wav','audio/wav'));
  if(!body.includes('id="stage"') || /<\/script/i.test(js) || !style.includes('data:font/woff2'))throw Error('Review offline entry and assets');
  return head+'  <link rel="icon" href="'+logo+'">\n  <style>\n'+style+'</style>\n</head>\n<body>\n'+
    '<!-- '+get('assets/credits.md')+' -->\n'+body+'<script>\n(()=>{\n"use strict";\n'+js+'\n})();\n</script>\n</body>\n</html>\n';
}
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const output=process.argv[2];
  if(!output || !output.toLowerCase().endsWith('.html'))throw Error('Supply the output .html path');
  if(path.resolve(output)===fileURLToPath(new URL('index.html',app)))throw Error('Choose a separate output file');
  fs.writeFileSync(output,standalone(),'utf8');
  console.log(output,fs.statSync(output).size,'bytes');
}
