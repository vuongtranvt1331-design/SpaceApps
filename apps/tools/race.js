// Race sprites use a small integer grid. The labels and clocks are painted on the
// display grid so Vietnamese accents stay clear even with ten very short lanes.
const ink = '#291b32', coffee = '#501e2a', wood = '#9e472c', gold = '#ffc65b', cream = '#fff2bd';
const round = Math.round, tau = Math.PI * 2;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
const mix = (a, b, p) => a + (b - a) * p;
const cloth = [
  ['#0a5160','#19cdb6','#aaffdf'], ['#982445','#fa5259','#ffbaa0'],
  ['#91531a','#ffd229','#fff8a3'], ['#383384','#8274ff','#dcd7ff'],
  ['#246142','#7fdb48','#dfff9a'], ['#904069','#ff89c6','#ffe2ec'],
  ['#225980','#4fb3fe','#b9f4ff'], ['#aa3e17','#ff9329','#ffed8b'],
  ['#6a3487','#cd76ff','#ffdcfb'], ['#4d627a','#e3efff','#ffffff']
];
// Legs and mane, shaded coat, body, reflected sunlight, blaze.
const coats = [
  ['#502332','#883232','#c45b35','#ef8c42','#ffce80'],
  ['#6a4247','#a56851','#e4ab74','#ffd692','#fff6ca'],
  ['#30223b','#493252','#66506a','#967285','#dfb299'],
  ['#785263','#ac8881','#e9cdb0','#fff1c9','#fff8ee'],
  ['#502131','#7e2b30','#ad4133','#df673e','#ffa759']
];

function layer(doc,w,h) {
  const image=doc.createElement('canvas');
  image.width=w; image.height=h;
  const g=image.getContext('2d');
  g.imageSmoothingEnabled=false;
  return g;
}
function box(g,c,x,y,w=1,h=1) {
  g.fillStyle=c;
  g.fillRect(round(x), round(y), round(w), round(h));
}
function line(g,c,x,y,tx,ty,size=1) {
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(tx-x), Math.abs(ty-y))));
  const half=Math.floor(size/2);
  g.fillStyle=c;
  for(let i=0;i<=steps;i++){
    g.fillRect(round(mix(x,tx,i/steps))-half, round(mix(y,ty,i/steps))-half, size, size);
  }
}
function poly(g,c,pts) {
  let top=Infinity, bottom=-Infinity;
  for(let j=1;j<pts.length;j+=2){
    top=Math.min(top,pts[j]);bottom=Math.max(bottom,pts[j]);
  }
  for(let y=Math.ceil(top);y<bottom;y++) {
    const cuts=[];
    for(let j=0;j<pts.length;j+=2) {
      const k=(j+2)%pts.length, a=pts[j+1], b=pts[k+1];
      if((a<=y && y<b)||(b<=y && y<a))cuts.push(round(mix(pts[j],pts[k],(y-a)/(b-a))));
    }
    cuts.sort((a,b)=>a-b);
    for(let k=0;k<cuts.length;k+=2)box(g,c,cuts[k],y,cuts[k+1]-cuts[k]+1);
  }
}
function oval(g,c,x,y,rx,ry) {
  for(let j=-ry;j<=ry;j++){
    const w=Math.floor(rx*Math.sqrt(1-(j/(ry+.25))**2));
    box(g,c,x-w,y+j,2*w+1);
  }
}

// One ten-frame stride, sampled at the stifle, hock and heel for the hind
// legs, and at the elbow, carpus and heel for the forelegs. Each far leg is
// offset in time, so contact travels from the hind pair to the fore pair.
const hind = [
  [28,38,23,42,31,50], [27,38,19,43,24,51], [24,37,15,42,16,51],
  [21,36,12,41, 8,49], [18,35,11,39, 4,44], [17,34,11,37, 5,40],
  [20,35,13,39,10,40], [24,36,17,42,18,43], [30,37,21,43,26,44],
  [31,37,24,41,33,46], [27,37,20,42,21,51], [26,39,16,43,13,50]
];
const fore = [
  [44,35,47,42,39,40], [44,35,51,41,43,43], [47,35,55,39,48,45],
  [49,35,58,37,57,44], [51,34,58,37,65,41], [51,35,57,39,64,46],
  [49,36,54,42,59,50], [46,37,49,43,51,51], [43,37,44,44,43,51],
  [42,36,43,43,36,46], [44,36,47,43,48,51], [45,42,52,49,46,50]
];

function horsePose(id,frame) {
  const beat=frame<10?tau*frame/10:0, down=frame===11;
  const tilt=down?3:round(Math.sin(beat));
  return {beat,tilt, bounce:down?5:frame===10?0:round(1.55*Math.cos(beat)),
    nod:down?9:frame===10?-3+id%4:tilt};
}

function horse(doc,id,frame) {
  const g=layer(doc,74,55);
  const [deep,mid,coat,light,shine]=coats[id%coats.length];
  const [dark,silk,trim]=cloth[id];
  const idle=frame===10, down=frame===11, running=frame<10;
  const {beat,bounce,tilt,nod}=horsePose(id,frame);
  // Articulate each leg behind its own body plane.
  function leg(back,far) {
    const f=running?(frame+(far?2:0))%10:frame;
    const dx=!running&&far?(back?6-id%3:-5-id%3):0;
    const [a,b,c,d,e,h]=(back?hind:fore)[f];
    const x=back?23:47, y=31+bounce+(back?-tilt:tilt);
    const j=a+dx, k=c+dx, m=e+dx, floor=h-(far?1:0);
    const knee=b+(far?-1:0), lower=d-(far?1:0);
    const color=far?deep:mid;
    line(g,ink,x,y,j,knee,7);
    line(g,ink,j,knee,k,lower,5);
    line(g,ink,k,lower,m,floor,4);
    line(g,color,x,y,j,knee,5);
    line(g,color,j,knee,k,lower,3);
    line(g,far?deep:coat,k,lower,m,floor,2);
    if(!far){
      line(g,coat,x+1,y,j+1,knee,3);
      line(g,light,j+1,knee,k+1,lower);
    }
    line(g,far?mid:shine,m,floor-1,m+1,floor,2);
    box(g,ink,m-1,floor+1,5,2);
    box(g,far?coffee:deep,m,floor+1,3);
  }
  leg(true,true);leg(false,true);
  // Tail swings independently of the trunk.
  const ty=idle?41:down?23:25+round(2.5*Math.sin(beat));
  const tx=idle?10:2;
  g.save();g.translate(0,bounce);
  poly(g,ink,[22,24,16,23,10,24,tx,ty,tx+2,ty+3,tx,ty+5,tx+6,ty+4,17,30,22,30]);
  line(g,deep,18,26,tx+2,ty+2,3);
  line(g,mid,15,25,tx+2,ty+1);
  line(g,ink,14,28,tx+3,ty+7);
  line(g,ink,13,25,tx+1,ty-2);
  // Barrel, hip and chest.
  poly(g,ink,[15,27,19,23,26,22,36,23,46,20,53,27,52,34,49,38,30,37,21,36,16,33]);
  poly(g,mid,[16,28,20,24,26,23,36,24,46,21,52,28,51,34,47,37,32,36,22,35,17,32]);
  poly(g,coat,[16,28,21,24,35,25,43,22,51,27,49,32,44,34,34,34,26,32,17,31]);
  oval(g,light,23,27,5,3);
  oval(g,coat,25,29,5,3);
  line(g,shine,19,26,22,24);
  box(g,light,30,31,8);
  g.restore();
  leg(false,false);leg(true,false);
  g.translate(0,bounce);
  oval(g,coat,23,30,5,4);
  oval(g,coat,47,30,5,4);
  line(g,light,50,27,47,32,2);
  line(g,mid,28,30,26,34);
  // Neck, mane, ears and cheek move together as the head nods.
  poly(g,ink,[40,24,48,17+nod,54,13+nod,59,12+nod,63,15+nod,57,23+nod,52,34,46,33]);
  poly(g,coat,[41,25,50,18+nod,55,14+nod,60,14+nod,58,21+nod,51,31,47,32]);
  poly(g,light,[45,25,54,15+nod,58,15+nod,55,21+nod,51,27]);
  line(g,mid,57,21+nod,52,30,2);
  g.save();g.translate(0,nod);
  poly(g,ink,[58,14,51,13,44,16,47,16,41,20,45,19,42,23,51,20,58,16]);
  line(g,mid,55,14,45,18);
  poly(g,ink,[56,13,55,9,60,13,65,9,64,15,71,22,70,26,65,27,60,23,55,22,54,18]);
  poly(g,coat,[56,18,59,14,63,15,70,22,68,25,60,21,56,21]);
  poly(g,mid,[56,17,59,21,64,23,58,23,55,21]);
  line(g,shine,62,15,68,21,2);
  box(g,ink,60,17,3,2);box(g,cream,62,17);
  line(g,ink,58,14,60,21);
  line(g,ink,66,20,64,24);
  box(g,gold,59,20,2,2);box(g,gold,64,23,2);
  box(g,deep,67,22,3,3);box(g,ink,68,22,2);
  g.restore();
  // Blanket, saddle and reins.
  poly(g,ink,[26,22,44,21,44,29,38,34,31,33,27,30]);
  poly(g,dark,[27,23,43,22,43,29,37,33,30,31]);
  poly(g,silk,[28,24,41,23,42,29,37,32,30,30]);
  line(g,trim,30,29,36,31);
  box(g,ink,27,21,15,4);box(g,wood,30,22,11,2);
  line(g,ink,46,18,54,23+nod,2);
  line(g,ink,54,23+nod,64,23+nod,2);
  line(g,gold,54,22+nod,64,22+nod);
  // Rider crouches and rises in the stirrups. Face and hat remain upright.
  const lean=down?5:idle?-3+id%3:0, rise=down?4:idle?0:round(Math.sin(beat));
  const x=39+lean,y=10+rise;
  line(g,ink,33,22,x,y+3,10);
  line(g,dark,33,22,x,y+3,8);
  line(g,silk,34,20,x,y+2,6);
  line(g,trim,x-2,y+2,x-5,y+7,2);
  line(g,ink,32,22,41,25,6);
  line(g,'#57436b',32,22,40,25,4);
  line(g,ink,41,25,38,31,5);
  box(g,ink,38,30,6,3);box(g,gold,38,30,2);
  box(g,gold,38,33,6);
  line(g,ink,x,y+4,43+lean,y+9,5);
  line(g,ink,43+lean,y+9,48,18,4);
  line(g,silk,x,y+4,43+lean,y+9,3);
  line(g,trim,43+lean,y+9,48,18,2);box(g,coffee,47,17,3,3);
  g.translate(x,y);
  line(g,ink,-2,1,-11,idle?4:tilt,3);
  line(g,silk,-2,1,-11,idle?4:tilt,2);
  box(g,ink,-4,-5,9,8);box(g,'#d07452',-1,-3,5,5);
  box(g,'#ffcb8a',0,-3,4,4);box(g,ink,2,-2,1,2);
  box(g,'#ffcb8a',4,0,2);
  box(g,ink,-5,-9,9,5);box(g,ink,-8,-6,16,3);
  box(g,silk,-4,-8,7,3);box(g,trim,-4,-8,4);
  box(g,dark,-6,-6,12);box(g,gold,-7,-5,14);
  return g.canvas;
}

// Paint the sunset and scenery in separate strips. Only their offsets change
// during the race, which keeps the skyline still and brings the fence close.
function scenery(doc,w,h) {
  const sky=layer(doc,w,h), mesas=layer(doc,w,h), town=layer(doc,w,h);
  let seed=12683;
  const rand=max=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*max);
  const dusk=['#854898','#b64d92','#d7548a','#ed5873','#fd7061','#ff8451','#ff9944','#ffb645','#ffc652','#ffe06f'];
  for(let y=0;y<h;y++) box(sky,dusk[Math.min(dusk.length-1,Math.floor(y/h*dusk.length))],0,y,w);
  for(let i=0;i<w/9;i++){
    const x=rand(w), y=rand(h*.69), c=y<h*.32?'#f57ab1':y<h*.52?'#ff9a88':'#ffd18a';
    const size=3+rand(w/13);
    box(sky,c,x,y,size);
    if(size>10)box(sky,c,x+4,y-1,size-8);
    if(size>16)box(sky,c,x+9,y-3,size-16,2);
  }
  const sunX=round(w*.54), sunY=round(h*.68), radius=round(Math.min(h*.24,w*.067));
  oval(sky,'#ffcd52',sunX,sunY,radius+2,radius+2);
  oval(sky,'#fff586',sunX,sunY,radius,radius);
  for(let y=3;y<radius;y+=3)box(sky,'#ffb550',sunX-radius,y+sunY,radius*2);
  for(let i=0;i<4;i++){
    const x=sunX+radius+8+i*5, y=round(h*.44)-i%2*3+i;
    line(sky,'#933150',x-2,y-1,x,y);line(sky,'#933150',x+2,y-1,x,y);
  }
  const base=round(h*.91);
  function bluff(x,width,height,dark,lit,edge) {
    const l=round(width*.26),top=base-height;
    poly(mesas,dark,[x,base,x+l,top+height*.52,x+l+1,top,x+width-l,top,
      x+width-l+2,top+height*.65,x+width,base]);
    box(mesas,lit,x+l+1,top,Math.max(2,width-2*l),3);
    for(let i=0;i<width/5;i++){
      box(mesas,lit,x+l+rand(width-2*l),top,1+rand(3),Math.min(height,4+rand(height*.65)));
    }
    box(mesas,edge,x+l+1,top,width-2*l);
    box(mesas,edge,x+width-l-2,top,2,Math.max(2,height*.36));
    for(let i=0;i<width/3;i++)box(mesas,lit,x+rand(width*.8),base-rand(height*.3),3+rand(width*.18));
  }
  for(let i=0;i<16;i++)bluff(rand(w),8+rand(w*.16),4+rand(h*.26),'#de6262','#ff8854','#ffab67');
  for(const p of [.03,.15,.24,.69,.78,.89]) {
    bluff(round(w*p),round(w*(.06+rand(8)/100)),round(h*(.34+rand(25)/100)),'#973e61','#bc4856','#ed6b58');
  }
  for(let i=0;i<w;i++)box(mesas,'#934060',i,base-1-Math.sin(i/17)*2,1,h);
  function cactus(x,y,r){
    const dark='#413353', lite='#736057';
    box(town,dark,x-1,y-r,3,r);box(town,lite,x-1,y-r+1,1,r-2);
    box(town,dark,x-4,y-r*.6,8,2);box(town,dark,x-5,y-r*.89,2,r*.32);
    box(town,dark,x+3,y-r*.76,2,r*.28);box(town,lite,x+3,y-r*.75);
  }
  function house(x,y,width,high) {
    const top=round(y-high);
    box(town,ink,x,top,width,high);
    box(town,'#743244',x+1,top+1,width-2,high-2);
    for(let i=2;i<high-1;i+=3)box(town,'#54203b',x+1,top+i,width-2);
    box(town,ink,x-2,top-2,width+4,3);box(town,'#d76542',x-2,top-2,width+4);
    box(town,ink,x+4,top-5,width-8,4);box(town,wood,x+5,top-4,width-10,2);
    for(let i=2;i<width-3;i+=6){
      box(town,ink,x+i,top+3,5,6);box(town,'#ff9c42',x+i+1,top+4,3,4);
      box(town,'#ffdf72',x+i+1,top+4,1,4);box(town,coffee,x+i+1,top+6,3);
    }
    box(town,ink,x-1,top+10,width+2,2);
    for(let i=0;i<width;i+=6)box(town,ink,x+i,top+10,2,Math.max(1,high-10));
  }
  function mill(x,y) {
    const r=Math.max(5,round(h*.13)), top=y-round(h*.38), c='#4b2940';
    line(town,c,x-r/2,y,x,top,2);line(town,c,x+r/2,y,x,top,2);
    line(town,c,x-r*.36,y-2,x+r*.25,top+r);
    line(town,c,x+r*.36,y-2,x-r*.25,top+r);
    line(town,c,x,top,x+r*1.7,top-2);
    box(town,c,x+r*1.65,top-4,4,5);
    for(let j=0;j<10;j++){
      const a=tau*j/10, dx=Math.cos(a), dy=Math.sin(a);
      line(town,c,x,top,x+r*dx,top+r*dy);
      line(town,c,x+r*.65*dx,top+r*.65*dy,x+r*dx,top+r*dy,2);
      box(town,'#cb674b',x+r*dx,top+r*dy);
    }
    oval(town,ink,x,top,2,2);box(town,gold,x,top);
  }
  if(h>28) {
    house(4,h-2,26,round(h*.36));house(30,h-2,19,round(h*.24));
    house(round(w*.87),h-3,23,round(h*.31));
    mill(round(w*.77),h-2);
    // Water tower on the edge of town.
    const x=round(w*.17), y=round(h*.66);
    for(const side of [-1,1]) {
      line(town,ink,x+side*4,y,x+side*6,h,2);
      line(town,ink,x+side*4,y+3,x-side*5,h-3);
    }
    box(town,ink,x-7,y-11,15,13);
    box(town,wood,x-6,y-10,12,10);
    for(let j=0;j<4;j++)box(town,j===1?'#f7864f':'#bf6043',x-5+j*3,y-10,1,10);
    for(const k of [-9,-3])box(town,coffee,x-6,y+k,13);
    poly(town,ink,[x-9,y-10,x,y-17,x+9,y-10]);
    line(town,'#fa9153',x-6,y-12,x,y-16);
  }
  for(let x=0;x<w;x+=3+rand(4)){
    const y=h-4-rand(3);
    box(town,'#5d3147',x,y,9,8);
    box(town,'#973e43',x+1,y,6);
    box(town,'#ff9f54',x+1,y,2);
    if(rand(12)===0)cactus(x,h-2,Math.max(5,rand(h*.28)));
  }
  return [sky.canvas,mesas.canvas,town.canvas];
}

function dirt(doc,w,h,number) {
  const g=layer(doc,w,h);
  const lane=h/number;
  for(let i=0;i<number;i++) {
    const a=round(i*lane), b=round((i+1)*lane);
    box(g,i%2?'#c16a43':'#d27b4c',0,a,w,b-a);
    box(g,'#aa4e35',0,a,w,1);
    box(g,'#e99153',0,a+1,w,1);
    for(let j=0;j<w*lane/46;j++){
      box(g,['#e9975a','#b4593d','#cf7343','#eea460'][j%4],
        Math.random()*w,a+2+Math.random()*(lane-4),1+Math.random()*3,1);
    }
    for(let x=round(w/16);x<w;x+=round(w/8)){
      box(g,'#ffcc79',x,a,round(w/18));
      const y=round(b-lane*.44);
      for(let j=0;j<2;j++){
        const cx=x+4*j;
        line(g,'#ffcf762e',cx-2,y-2,cx,y,2);line(g,'#ffcf762e',cx,y,cx-2,y+2,2);
      }
    }
  }
  return g.canvas;
}

// Normalized time and distance stay independent of screen size and frame rate.
// Slopes in this cubic are displacements over one complete interval.
function raceCurve(a,b,m0,m1,u) {
  const v=1-u;
  return a+(b-a)*u*u*(1+2*v)+u*v*(m0*v-m1*u);
}
export function racePace(seconds,margin,random=Math.random) {
  // Each horse gets its own surges. Use monotone tangents so a change of
  // speed never sends it backwards or makes it stop between checkpoints.
  const n=clamp(round(seconds/1.45),6,10), step=.875/n;
  const points=[0];
  for(let j=1;j<n;j++)points.push(Math.max(points[j-1]+step*.32, j*step+(random()-.5)*.108));
  points.push(.875+margin);
  const delta=points.slice(1).map((v,i)=>v-points[i]);
  const tangent=delta.map((d,i)=>i ? 2*d*delta[i-1]/(d+delta[i-1]) : d);
  tangent.push(step);
  return t=>{
    if(t>=.875)return t+margin;
    const i=Math.min(n-1,Math.floor(t/step));
    return raceCurve(points[i],points[i+1],tangent[i],tangent[i+1],t/step-i);
  };
}

// Slow the lane's clock itself. After release, rejoin its original path
// progressively, before any of the saved finish times can be reached.
export function runnerPosition(r,t) {
  const event=r.trick;
  if(!event || t<=event.impact || t>=event.end)return r.pace(t);
  const {impact,release,end,kind}=event;
  const rate=kind==='lasso' ? .012 : 0;
  const held=impact+(Math.min(t,release)-impact)*rate;
  if(t<=release)return r.pace(held);
  const duration=end-release;
  return r.pace(raceCurve(held,end,rate*duration,duration,(t-release)/duration));
}
export function setRaceTrap(runners,kind,t,seconds,reach,random=Math.random) {
  if(t>.87 || !runners.length || (kind!=='fall' && kind!=='lasso'))return false;
  const free=r=>!r.trick || t>=r.trick.end;
  const rope=kind==='lasso';
  const candidates=runners.filter(free);
  if(!candidates.length)return false;
  // Lock the actual leader at the instant of the throw, even if overtaken.
  const chosen=rope ? runners.reduce((a,b)=>b.p>a.p?b:a) :
    candidates[Math.floor(random()*candidates.length)];
  if(!free(chosen))return false;
  const impact=t+(rope?Math.min(.019,.16/seconds):0);
  const hold=Math.min(rope ? .09 : .08,(rope?1.55:1.25)/seconds,(.925-impact)/3);
  const release=impact+hold;
  for(const r of candidates) {
    if(r!==chosen && (rope || Math.abs(r.lane-chosen.lane)!==1 || Math.abs(r.p-chosen.p)>reach))continue;
    r.trick={kind,start:t,impact,release,end:Math.min(.925,release+hold*2.05)};
  }
  return true;
}

export function createRace(canvas,onCue=()=>{}) {
  const doc=canvas.ownerDocument, win=doc.defaultView;
  const ctx=canvas.getContext('2d');
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const sprites=new Map();
  let runners=[], ranking=[], playState=null, frameHandle, destroyed=false;
  let W=0,H=0,scene,terrain,top,foot,lane,pixel,board,span,size,track;
  let elapsed=0, progress=0;
  const font=' "Plus Jakarta Sans", system-ui, sans-serif';
  function sprite(i,phase) {
    const key=i*12+phase;
    if(!sprites.has(key))sprites.set(key,horse(doc,i,phase));
    return sprites.get(key);
  }
  function layout() {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if(!width || !height || destroyed || !runners.length)return;
    const ratio=Math.min(2,Math.max(height<440?2:1,win.devicePixelRatio||1));
    W=width;H=height;
    canvas.width=round(W*ratio);canvas.height=round(H*ratio);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    ctx.imageSmoothingEnabled=false;
    const n=runners.length;
    pixel=Math.max(1,round(W/410));
    top=round(H*clamp(.43-.021*n,.21,.42));
    foot=clamp(round(H*.025),5,18);
    lane=(H-top-foot)/n;
    const fontSize=clamp(lane*.33,10,clamp(W*.022,13,18));
    ctx.font='800 '+fontSize+'px'+font;
    const maxName=Math.max(...runners.map(r=>ctx.measureText(r.name).width));
    board=round(Math.min(W*.34,Math.max(Math.min(W*.24,186),maxName+Math.min(53,lane+14))));
    span=W-board;
    size=Math.min(lane*.98,span*.245,170);
    track=span*5.3;
    scene=scenery(doc,round(W/pixel),round(top/pixel));
    terrain=dirt(doc,round(span/pixel),round((H-top-foot)/pixel),n);
    paint();
  }

  function text(value,x,y,px,color,max,align='center',mono=false) {
    ctx.font='800 '+px+'px'+(mono?' ui-monospace, Consolas, monospace':font);
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
    ctx.fillText(value,round(x),round(y),max);
  }
  function plaque(x,y,w,h,border,fill) {
    box(ctx,ink,x+2,y,w-4,h+2);box(ctx,ink,x,y+2,w,h-2);
    box(ctx,border,x+2,y+1,w-4,h-2);box(ctx,border,x+1,y+2,w-2,h-4);
    box(ctx,fill,x+3,y+2,w-6,h-4);box(ctx,fill,x+2,y+3,w-4,h-6);
  }
  function tile(img,x,y,w,h,offset) {
    const left=x-round(offset%w);
    ctx.drawImage(img,left,y,w,h);
    ctx.drawImage(img,left+w,y,w,h);
  }
  function fence(y,cam,depth) {
    const unit=pixel, pitch=unit*29;
    box(ctx,coffee,0,y, W,4*unit);
    box(ctx,'#e5834d',0,y, W,unit);
    box(ctx,wood,0,y+unit,W,unit);
    for(let x=-(round(cam*depth)%pitch);x<W;x+=pitch) {
      box(ctx,ink,x,y-3*unit,5*unit,7*unit);
      box(ctx,wood,x+unit,y-2*unit,3*unit,5*unit);
      box(ctx,gold,x+unit,y-2*unit,2*unit,unit);
      box(ctx,ink,x+2*unit,y,unit,unit);
    }
  }
  function marker(x,meters) {
    const finish=meters===1000, start=!meters;
    const unit=pixel;
    const dy=round(Math.min(top*.42,27*unit));
    const banner=round(clamp(H*.034,12,20));
    const bw=round((start?6.1:finish?3.6:4.3)*banner);
    if(x<board-bw || x>W+bw)return;
    const label=finish?'ĐÍCH':start?'XUẤT PHÁT':meters+' m';
    if(start||finish){
      const sq=clamp(round(lane*.13),3,10);
      for(let y=top,k=0;y<H-foot;y+=sq,k++){
        box(ctx,k%2?ink:cream,x-sq,y,sq,sq);
        box(ctx,k%2?cream:ink,x,y,sq,sq);
      }
    }
    box(ctx,ink,x-3*unit,top-dy,6*unit,dy);
    box(ctx,wood,x-2*unit,top-dy,4*unit,dy);
    box(ctx,'#ffad62',x-unit,top-dy,unit,dy);
    const cx=clamp(x,bw/2+5,W-bw/2-6);
    plaque(cx-bw/2,top-dy,bw,banner+4,gold,finish?'#a82937':'#562332');
    text(label,cx,top-dy+banner/2+2,banner*.79,cream,bw-7);
    if(!start&&!finish)return;
    if(top>75) {
      for(const side of [-1,1]) {
        const tx=cx+side*(bw/2+3*unit), ty=top-dy;
        box(ctx,coffee,tx,ty-2,2*unit,dy);
        box(ctx,gold,tx,ty-2,unit,dy);
        for(let row=0;row<4;row++)for(let col=0;col<6;col++) {
          const colour=finish?((col+row)%2?cream:ink):row===0?gold:'#d63945';
          if(start && col>=5 && (row===1||row===2))continue;
          box(ctx,colour,tx+side*(2+col*2)*unit,ty+(row*2+(col<3?0:1))*unit,2*unit,2*unit);
        }
      }
    }
    for(let i=0;i<runners.length;i++){
      const y=round(top+i*lane);
      box(ctx,ink,x-4*unit,y-2*unit,8*unit,4*unit);
      box(ctx,wood,x-3*unit,y-unit,6*unit,2*unit);
      box(ctx,gold,x-2*unit,y-unit,2*unit,unit);
      if(start && progress===0){
        box(ctx,coffee,x+unit*2,y,4*unit,lane*.3);
        box(ctx,'#ffce76',x+unit*3,y,unit,lane*.23);
      }
    }
  }
  function header(leader) {
    const left=round(clamp(W*.03,14,26)), right=W-left;
    const y=clamp(round(top*.08),6,15), h=round(clamp(top*.34,19,40));
    const px=round(clamp(h*.52,10,20));
    const mid=y+h/2;
    plaque(left,y,right-left,h,'#f6b564','#251a32');
    const x0=left+h*.88;
    const cx=left+h*.48, r=round(h*.22);
    oval(ctx,gold,round(cx),round(mid),r+1,r+1);oval(ctx,ink,round(cx),round(mid),r-1,r-1);
    line(ctx,cream,cx,mid-r+2,cx,mid);line(ctx,cream,cx,mid,cx+r*.49,mid);
    text(elapsed.toFixed(1)+' s',x0,mid,px,cream,px*4.3,'left',true);
    const a=round(x0+4.8*px), b=round(right-(W<470?5.3:9.5)*px), dh=round(h*.25);
    const part=clamp(leader.p,0,1);
    const length=b-a;
    box(ctx,'#594359',a,mid-dh/2,length,dh);
    box(ctx,'#1bbda5',a,mid-dh/2,part*length,dh);
    box(ctx,'#97ffe0',a,mid-dh/2,part*length,Math.max(1,dh*.3));
    for(let j=1;j<5;j++)box(ctx,ink,a+j*length/5,mid-dh/2,1,dh);
    box(ctx,gold,a+part*length-1,mid-dh/2-2,3,dh+4);
    const meters=Math.floor(part*1000);
    text((meters===1000?'1.000':meters)+(W<470?' m':' / 1.000 m'),right-px*.7,mid,px,gold,right-b-px*1.35,'right',true);
  }
  function nameBoard(r,i,leader) {
    const y=round(top+i*lane), h=round(top+(i+1)*lane)-y;
    const [,silk,bright]=cloth[i];
    const active=r===leader && progress>0;
    box(ctx,ink,0,y,board,h);
    box(ctx,active?'#664038':i%2?'#312541':'#382c49',0,y+1,board-3,h-2);
    box(ctx,active?gold:'#866076',board-3,y,2,h-1);
    if(active && progress===1) {
      box(ctx,gold,0,y,board);box(ctx,gold,0,y+h-1,board);
    }
    const badge=round(Math.min(h*.70,board*.21,30));
    const left=round(clamp(board*.047,4,11));
    const center=y+h/2;
    box(ctx,silk,left,center-badge/2,badge,badge);
    box(ctx,bright,left,center-badge/2,badge,1);
    text(String(r.index+1),left+badge/2,center,Math.min(15,badge*.62),ink,badge-2,'center',true);
    const tx=left+badge+Math.max(4,left*.8), available=board-tx-left;
    const size=round(clamp(lane*.33,10,clamp(W*.022,13,18)));
    ctx.font='800 '+size+'px'+font;
    const label=r.name, color=active?'#ffdc89':'#fff7ea';
    if(ctx.measureText(label).width<=available || h<17){
      text(label,tx,center,size,color,available,'left');
    }else{
      const words=label.split(' ');
      let split=0, distance=Infinity;
      for(let k=1;k<words.length;k++){
        const gap=Math.abs(words.slice(0,k).join(' ').length-(label.length-1)/2);
        if(gap<distance){distance=gap;split=k;}
      }
      const a=split?words.slice(0,split).join(' '):label.slice(0,label.length/2);
      const b=split?words.slice(split).join(' '):label.slice(label.length/2);
      const px=Math.min(size,h*.414);
      text(a,tx,center-px*.59,px,color,available,'left');
      text(b,tx,center+px*.59,px,color,available,'left');
    }
  }

  // The back half of the loop and the tether pass behind the sprite. The
  // visible half closes on the same moving point as the bridle in horse().
  function lasso(i,frame,left,base,scale,event,front) {
    const {nod,bounce}=horsePose(i,frame);
    const open=progress<event.impact ? (event.impact-progress)/(event.impact-event.start) :
      clamp((progress-event.release)*playState.seconds/.16,0,1);
    const cx=left+(53-open*27)*scale;
    const rx=Math.max(3,(8+open*12)*scale), ry=Math.max(3,(6+open*5)*scale);
    const cy=base+Math.max(ry*1.1+2,(22+nod+bounce-open*9)*scale);
    const sx=cx-rx,sy=cy-ry*.42;
    for(const c of [coffee,gold]){
      const z=c===coffee?Math.max(3,round(3.3*scale)):Math.max(1,round(1.65*scale));
      if(!front){
        let prevX=sx,prevY=sy;
        for(let j=1;j<=18;j++){
          const v=j/18, x=mix(sx,board,v);
          const y=sy+size*(.13*v+open*.1*Math.sin(v*tau));
          line(ctx,c,prevX,prevY,x,y,z);
          prevX=x;prevY=y;
        }
      }
      let ax=cx+rx,ay=cy+ry*.42;
      for(let j=1;j<=16;j++){
        const a=Math.PI*j/16;
        const x=cx+rx*Math.cos(a),y=cy+ry*((front?1:-1)*Math.sin(a)+.42*Math.cos(a));
        line(ctx,c,ax,ay,x,y,z);
        ax=x;ay=y;
      }
    }
    if(front){
      const knot=clamp(round(scale*3),2,5);
      box(ctx,coffee,sx-knot,sy-knot,knot*2,knot*2);
      box(ctx,cream,sx-knot/2,sy-knot/2,knot,knot);
    }
  }
  function paintHorse(r,i,x,y) {
    const running=!!playState && !reduced?.matches;
    const event=running && r.trick;
    const held=event && progress>=event.impact && progress<event.release;
    const fall=held && event.kind==='fall';
    const rope=event && event.kind==='lasso' && (progress-event.release)*playState.seconds<.16;
    const angle=round((r.p*track/size*.69)*10)+i*2;
    const frame=fall?11:!running||held?10:angle%10;
    const scale=size/55;
    const bottom=y+size*.47, left=x-71*scale,base=bottom-size+scale;
    oval(ctx,'#642c3477',round(left+35*scale),round(bottom-2*scale),round(24*scale),Math.max(1,round(2*scale)));
    const impactDust=fall ? clamp(1-(progress-event.impact)*playState.seconds/.32,0,1) : 0;
    if((running&&!held)||impactDust>0){
      for(let j=0;j<13;j++){
        const dust=fall?1-impactDust:(j*.39+progress*14+i*.31)%1;
        const dx=left+(fall?(12+4*j)*scale+(j-6)*dust*scale*4:21*scale-dust*size*.65);
        const dy=bottom-3*scale-(j%4+2)*dust*scale*(fall?4:1);
        const z=Math.max(1,scale*(1+(j%4))*(1-dust));
        box(ctx,j%3?'#ffd787bf':'#ffad59',dx,dy,z*2,z);
      }
    }
    if(rope)lasso(i,frame,left,base,scale,event,false);
    ctx.drawImage(sprite(i,frame),round(left),round(base),round(74*scale),round(size));
    if(rope)lasso(i,frame,left,base,scale,event,true);
    if(fall){
      const f=(progress-event.impact)/(event.release-event.impact);
      for(let j=0;j<3;j++){
        const cx=left+size*(.71+j*.23),cy=y-size*(.29+Math.sin(j*2+f*7)*.075);
        const z=Math.max(1,round(scale*(2.6+.6*Math.cos(j+f*9))));
        box(ctx,coffee,cx-z-1,cy-1,z*2+3,3);
        box(ctx,coffee,cx-1,cy-z-1,3,z*2+3);
        box(ctx,gold,cx,cy-z,1,z*2+1);
        box(ctx,cream,cx-z,cy,z*2+1,1);
      }
    }
    if(progress===1 && r.index===ranking[0]?.index){
      const unit=Math.max(1,Math.min(round(size/19),Math.floor(span*.16/13)));
      const cx=round(x+span*.074), cy=round(y);
      const crown=['      k      ','     kyk     ','k    kyk    k','kyk kyyyk kyk',
        'kyykywwwykyyk',' kwwyyyyywwk ',' kyyyryyyyyk ','  koooooook  ','  kyyyyyyyk  ','   kkkkkkk   '];
      const colors={k:ink,y:gold,w:cream,r:'#f2433d',o:'#df632e'};
      crown.forEach((row,j)=>[...row].forEach((ch,k)=>{
        if(colors[ch])box(ctx,colors[ch],cx+(k-6)*unit,cy+(j-5)*unit,unit,unit);
      }));
    }
  }
  function raceView() {
    const leader=runners.reduce((a,b)=>b.p>a.p?b:a);
    const start=board+Math.max(size*1.42,span*.24);
    const cam=Math.max(0, start+leader.p*track-(board+span*.82));
    // Widen the field of view when a stopped horse drops off the pack.
    // Markers and noses share this projection, even if the window is resized.
    const leadX=start+leader.p*track-cam;
    const gap=leader.p-runners.reduce((min,r)=>Math.min(min,r.p),leader.p);
    const course=gap ? Math.min(track,(leadX-board-size*1.34)/gap) : track;
    return {leader,cam,course,origin:leadX-leader.p*course};
  }
  function paint() {
    if(!W || !H || !runners.length || destroyed)return;
    const {leader,cam,course,origin}=raceView();
    ctx.drawImage(scene[0],0,0,W,top);
    tile(scene[1],0,0,W,top,cam*.034);
    tile(scene[2],0,0,W,top,cam*.14);
    ctx.save();
    ctx.beginPath();ctx.rect(board,top,span,H-top);ctx.clip();
    tile(terrain,board,top,span,H-top-foot,cam);
    ctx.restore();
    fence(top-pixel*4,cam,.8);
    for(let i=0;i<=5;i++)marker(origin+i*course/5,i*200);
    ctx.save();ctx.beginPath();ctx.rect(board,top,span,H-top);ctx.clip();
    runners.forEach((r,i)=>paintHorse(r,i,origin+r.p*course,top+lane*(i+.5)));
    ctx.restore();
    runners.forEach((r,i)=>nameBoard(r,i,leader));
    box(ctx,coffee,0,H-foot,W,foot);
    fence(H-foot+pixel,cam,1);
    header(leader);
  }

  function stop(done=false) {
    if(frameHandle!==undefined)win.cancelAnimationFrame(frameHandle);
    frameHandle=undefined;
    const state=playState;
    if(!state)return;
    win.clearTimeout(state.deadline);
    playState=null;
    if(done){
      elapsed=state.seconds;progress=1;
      for(const r of runners){r.p=1+r.margin;r.trick=null;}
      paint();
      onCue('finish');
    }
    state.resolve({ranking});
  }
  // A persisted result restores the finish frame, including the winning lane.
  function show(list, result) {
    if(destroyed)return;
    stop();
    runners=list.map((r,i)=>({index:r.index,name:r.name,p:0,lane:i}));
    progress=0;elapsed=0;ranking=[];
    if(!list.length) {
      ctx.clearRect(0,0,W,H);
      return;
    }
    if(Array.isArray(result) && result.length===list.length &&
       list.every(r=>result.some(s=>s.index===r.index && Number.isFinite(s.time) && s.time>0))){
      ranking=result;
      elapsed=result[result.length-1].time;
      progress=1;
      for(const r of runners)r.p=2-result.find(s=>s.index===r.index).time/elapsed;
    }
    layout();
  }

  function effect(kind) {
    if(!playState)return;
    if(kind==='finish'){stop(true);return;}
    if(reduced?.matches || !track)return;
    // Adjacent lanes only, and the horses' bodies must still overlap.
    const reach=size*1.04/raceView().course;
    if(setRaceTrap(runners,kind,progress,playState.seconds,reach))onCue(kind);
  }
  function tick(now) {
    const s=playState;
    if(!s || destroyed)return;
    const actual=Math.max(0,now-s.start)/1000;
    progress=Math.min(1,actual/s.wall);
    elapsed=progress*s.seconds;
    if(progress>=1){stop(true);return;}
    if(!reduced?.matches){
      for(const r of runners){
        r.p=runnerPosition(r,progress);
        if(r.trick && progress>=r.trick.end)r.trick=null;
      }
      while(s.events.length && s.events[0].at<=progress){
        const e=s.events.shift();
        if(progress-e.at<.09)effect(e.kind);
      }
      if(actual>=s.nextBeat){
        if(runners.some(r=>!r.trick || progress<r.trick.impact || progress>=r.trick.release))onCue('gallop');
        s.nextBeat=actual+.23;
      }
      paint();
    }
    if(playState===s)frameHandle=win.requestAnimationFrame(tick);
  }
  function play(list,winnerIndex,options={}) {
    if(destroyed)return Promise.resolve({ranking:[]});
    if(!list.some(r=>r.index===winnerIndex))return Promise.reject(Error('Người được gọi phải có mặt trong lượt đua.'));
    show(list);
    const duration=clamp(Number(options.duration)||13,2,120);
    const seconds=round(duration*(.986+Math.random()*.031)*100)/100;
    const order=runners.filter(r=>r.index!==winnerIndex);
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];
    }
    order.unshift(runners.find(r=>r.index===winnerIndex));
    // Give every pair its own time gap. Normalize their sum to keep the pack
    // within the camera at the finish, even for a ten-lane photo finish.
    const spacing=order.map((_,i)=>i ? .6+Math.random() : 0);
    const spare=Math.max(0,round(seconds*100*(.037+Math.random()*.027))-order.length+1);
    const weight=spacing.reduce((sum,value)=>sum+value,0);
    let remaining=weight;
    ranking=order.map((r,i)=>{
      remaining-=spacing[i];
      const centiseconds=order.length-i-1+(weight?round(spare*remaining/weight):0);
      const time=(round(seconds*100)-centiseconds)/100;
      r.margin=1-time/seconds;
      r.pace=racePace(seconds,r.margin);
      return {index:r.index,time};
    });
    options.onRanking?.(ranking);
    const events=options.tricks===false?[]:[{at:.24,kind:'lasso'},{at:.54,kind:'fall'}];
    return new Promise(resolve=>{
      playState={seconds,start:win.performance.now(),wall:reduced?.matches ? .65 : seconds,
        events,resolve,nextBeat:.14};
      // Animation frames pause in a hidden tab. Keep the same preselected
      // finishing order when the timer fires or the page resumes.
      playState.deadline=win.setTimeout(()=>stop(true),playState.wall*1000+40);
      onCue('start');
      frameHandle=win.requestAnimationFrame(tick);
    });
  }
  const observer=new win.ResizeObserver(layout);
  observer.observe(canvas);
  doc.fonts?.ready.then(()=>{if(!destroyed && runners.length)layout();});
  function destroy() {
    destroyed=true;
    stop();observer.disconnect();sprites.clear();
    runners=[];scene=null;terrain=null;
  }
  return {show,play,effect,destroy};
}
