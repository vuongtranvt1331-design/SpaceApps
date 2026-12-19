// Pixel art for the head-on Western stage. The dial and both hands move on
// separate layers. No game state, student data or sounds are owned by the art.
const reloadTimes = {open:395, insert:940, withdraw:1310, shut:1630, rotate:1720, end:2480};
const easeFrame=(t,start,end)=>{
  const x=Math.max(0,Math.min(1,(t-start)/(end-start)));
  return x*x*(3-2*x);
};
// The hand must clear the open cylinder before it swings home. Only the
// latched cylinder turns. The visible loading slot never reveals the draw.
export function revolverReload(t){
  const {open,insert,withdraw,shut,rotate,end}=reloadTimes;
  const opening=easeFrame(t,0,open)*(1-easeFrame(t,withdraw,shut));
  const travel=1-easeFrame(t,open,insert-30)+easeFrame(t,insert+58,withdraw);
  const spin=easeFrame(t,rotate,end);
  const brass=t<insert?0:1-easeFrame(t,rotate+80,rotate+340);
  return {opening,travel,spin,brass};
}

export function createRevolver(canvas, onCue) {
  const doc=canvas.ownerDocument, win=doc.defaultView;
  const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const W=320, H=180, tau=Math.PI*2, round=Math.round;
  const ink='#29192f', wine='#6b2e37', chestnut='#9c4129', rust='#c45627';
  const orange='#ed8228', gold='#ffb932', honey='#ffe06c', ivory='#fffbc5';
  const coal='#242139', slate='#414661', pewter='#6d7d97', silver='#a4bec9', frost='#e3fffa';
  const pine='#104e5d', teal='#087d80';
  const leather='#b7623f', shade='#d58d52', sand='#efbb73', cream='#ffe5ab';
  const clamp=x=>Math.max(0,Math.min(1,x));
  const range=easeFrame;
  const arc=(x,y,r,a)=>[round(x+r*Math.sin(a)),round(y-r*Math.cos(a))];
  const raw=(x,y)=>[round(x),round(y)];
  const X=160, M=42, C=80;
  const front=(x,y)=>raw(X+x,y);
  canvas.width=W;
  canvas.height=H;
  canvas.style.imageRendering='pixelated';
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingEnabled=false;

  function sprite(w,h,draw){
    const sheet=doc.createElement('canvas');
    sheet.width=w;
    sheet.height=h;
    const g=sheet.getContext('2d');
    g.imageSmoothingEnabled=false;
    draw(g);
    return sheet;
  }
  function pixel(g,x,y,w,h,color){
    g.fillStyle=color;
    g.fillRect(x,y,w,h);
  }
  function disk(g,x,y,r,color){
    for(let i=-r;i<=r;i++){
      const span=Math.floor(Math.sqrt((r+.32)**2-i*i));
      pixel(g,x-span,y+i,2*span+1,1,color);
    }
  }
  function path(g,points,color,width){
    g.fillStyle=color;
    const pad=width>>1;
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [a,b]=points[i];
      const n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
      for(let k=0;k<=n;k++)g.fillRect(round(x+(a-x)*k/n)-pad,round(y+(b-y)*k/n)-pad,width,width);
    }
  }
  // Fill concave outlines in scanlines. Slanted metal, leather and engraved
  // lines all get the same hard pixel steps, without browser antialiasing.
  function shape(g,points,color,outline=0,border=ink){
    if(outline)path(g,[...points,points[0]],border,outline*2+1);
    const ys=points.map(p=>p[1]), bottom=Math.max(...ys);
    for(let y=Math.min(...ys);y<bottom;y++){
      const cuts=[];
      for(let i=0;i<points.length;i++){
        const [x1,y1]=points[i], [x2,y2]=points[(i+1)%points.length];
        if((y1<=y)===(y2<=y))continue;
        cuts.push(round(x1+(x2-x1)*(y+.5-y1)/(y2-y1)));
      }
      cuts.sort((a,b)=>a-b);
      for(let i=0;i+1<cuts.length;i+=2)pixel(g,cuts[i],y,cuts[i+1]-cuts[i],1,color);
    }
  }
  function tools(g,map=front){
    function points(coords){
      const result=[];
      for(let i=0;i<coords.length;i+=2)result.push(map(coords[i],coords[i+1]));
      return result;
    }
    const p=(c,coords,w=0,b)=>shape(g,points(coords),c,w,b);
    const l=(c,w,...coords)=>path(g,points(coords),c,w);
    const d=(c,r,x,y)=>disk(g,...map(x,y),r,c);
    const screw=(x,y,r=3)=>{
      const [u,v]=map(x,y);
      disk(g,u,v,r+1,ink);
      disk(g,u,v,r,gold);
      disk(g,u,v-1,r-1,honey);
      pixel(g,u-r+1,v-1,r,1,ivory);
      path(g,[[u-r+1,v+1],[u+r-1,v-1]],wine,1);
    };
    return {p,l,d,screw};
  }
  function glint(g,x,y,r){
    if(!r)return;
    pixel(g,x-r,y,r*2+1,1,honey);
    pixel(g,x,y-r-1,1,r*2+3,honey);
    if(r>=3)pixel(g,x-1,y-1,3,3,ivory);
    pixel(g,x,y,1,1,'#fff');
  }


  const bore='#0c0b19', navy='#182039', blue='#343955';
  const steel=[coal,blue,slate,pewter,'#8da0b5',silver,'#c7dce2',frost];
  const brass=[wine,chestnut,rust,orange,gold,honey,'#fff2a3',ivory];
  // A discontinuous, high-contrast sky reflection gives the curved edges
  // separate polished facets even at the smallest display size.
  function band(g,x,y,r,w,palette=steel,recess=false){
    const inner=r-w;
    for(let j=-r;j<=r;j++){
      const half=Math.floor(Math.sqrt((r+.32)**2-j*j));
      const inside=Math.abs(j)<inner?Math.floor(Math.sqrt((inner+.32)**2-j*j)):-1;
      for(let i=-half;i<=half;i++){
        if(i>=-inside&&i<=inside)continue;
        const h=Math.hypot(i,j),q=recess?-1:1;
        const lux=q*(-i*.62-j*.78)/h;
        const stripe=Math.abs((i-.51*j)/h);
        let n=round(2.3+lux*2);
        if(stripe<.23)n+=2;
        if(Math.abs((i+.8*j)/h)<.13)n+=2;
        if(stripe<.075)n+=2;
        if(h>r-.55)n+=1;
        if(w>3&&h<=inner+1.4)n-=2;
        pixel(g,x+i,y+j,1,1,palette[Math.max(0,Math.min(7,n))]);
      }
    }
  }
  const spur=sprite(44,32,g=>{
    const {p,l}=tools(g,(x,y)=>raw(x+22,y));
    p(blue,[-8,28,-8,16,-15,10,-15,5,-12,2,12,2,15,5,15,10,8,16,8,28],2);
    p(pewter,[-13,9,-13,4,13,4,13,9,7,15,-7,15]);
    l(silver,2,-12,5,12,5);
    for(let x=-10;x<=10;x+=4)l(ink,2,x,5,x,10);
    l(steel[4],2,-6,14,-6,25);
  });
  const foundation=sprite(W,H,g=>{
    const {p,l,screw,d}=tools(g);
    // Behind the grip, the wrist approaches from below. Only the cuff and
    // the outside edges of the palm peek out past the knuckles.
    p(pine,[-37,120,-55,130,-62,153,-62,167,-51,175,36,175,49,163,49,146,38,123],2);
    p(blue,[-60,155,-48,137,-29,150,34,131,48,149,45,165,36,174,-48,174,-60,166]);
    p(teal,[-57,145,-51,133,-42,130,-50,158,-59,164]);
    p(slate,[-56,163,-46,147,-48,169,-43,173,-50,172]);
    l(gold,3,-49,131,-54,148,-50,162,-36,173);
    l(honey,1,-47,132,-52,148,-48,161);
    l(gold,2,44,141,39,155,25,171);
    screw(-54,164,3);
    screw(39,165,3);
    // Broad thenar pad at screen right, narrowing into one raised thumb.
    p(wine,[-43,114,-30,102,5,97,31,91,44,104,51,126,48,145,35,161,17,169,-23,166,-46,145],2);
    p(leather,[-45,119,-38,110,30,104,45,109,50,130,46,143,33,157,16,164,-38,149]);
    p(shade,[21,124,44,111,48,128,45,140,37,149,26,155,17,152]);
    p(sand,[37,125,45,119,46,131,41,141,33,147,35,138]);
    l(chestnut,2,26,129,30,136,28,146,21,153);
    l(wine,2,21,150,27,153,36,150);
    // Side of the thumb, bent gently back in towards the steel frame.
    p(chestnut,[26,112,34,101,35,90,40,81,48,80,54,85,56,95,53,108,51,118,44,127,33,133,23,129],2);
    p(shade,[32,110,38,98,39,86,43,82,48,82,53,87,54,94,51,106,49,116,43,123,36,126,29,124]);
    p(sand,[43,83,48,83,52,88,52,94,49,100,43,98,41,91]);
    p(sand,[37,107,44,101,50,105,48,113,43,120,34,123,31,120]);
    l(cream,2,46,84,49,86,50,89);
    l(cream,2,42,105,39,110,34,114);
    l(wine,2,39,99,46,99,50,102);
    l(leather,1,47,104,43,102,41,103);
    l(chestnut,1,42,116,36,119,32,119);
    l(wine,2,29,127,36,129,41,128);
    // The butt is mostly hidden by the three curled fingers.
    p(wine,[-19,106,-23,130,-23,166,-18,174,18,174,22,166,21,130,19,106],2);
    p(rust,[-17,108,-19,163,-15,168,17,168,20,139,14,110],1);
    l(gold,1,19,139,20,163);
    p(pewter,[-22,165,-17,168,17,168,22,165,22,172,17,176,-17,176,-22,172],2);
    l(silver,2,-20,168,-15,170,16,170,20,168);
    l(slate,2,-17,174,17,174);
    p(gold,[-9,170,-6,168,6,168,9,170,8,175,-8,175],1);
    screw(0,172,2);
    // Symmetric steel frame. The exposed opening is visible when the dial swings out.
    p(slate,[-20,14,-30,24,-32,41,-44,54,-48,72,-44,101,-32,111,-24,120,-23,124,
       23,124,24,120,32,111,44,101,48,72,44,54,32,41,30,24,20,14],2);
    for(const side of [-1,1]){
      const t=tools(g,(x,y)=>front(side*x,y));
      t.p(side<0?pewter:blue,[18,17,28,25,31,42,43,55,46,77,40,99,25,113,21,107,30,63,20,36]);
      t.p(side<0?silver:pewter,[24,23,29,28,31,43,41,54,42,59,36,54,27,47]);
      t.l(ink,3,30,42,29,51,40,59,45,76,42,92);
      t.l(gold,2,30,40,31,49,41,56,46,74,44,89);
      t.l(side<0?ivory:orange,1,32,45,37,51,41,54);
      t.p(blue,[17,109,31,94,41,94,41,102,30,112,18,124,11,121]);
      t.l(pewter,2,22,116,38,101);
      t.l(chestnut,2,42,64,44,76,42,86);
      t.l(gold,1,42,62,44,73,43,82);
      t.l(side<0?ivory:honey,1,40,60,42,65,43,75);
      t.p(orange,[41,77,44,81,42,87,40,82]);
      t.l(honey,1,41,78,42,83);
      t.screw(36,55,3);
      t.screw(35,102,3);
    }
    d(ink,39,0,C);d(navy,35,0,C);d(bore,30,0,C);
    band(g,X,C,37,4,steel,true);
    d(slate,17,0,C);d(coal,15,0,C);d(ink,10,0,C);d(pewter,6,0,C);d(blue,4,0,C);
    p(blue,[-17,109,17,109,19,123,12,143,-12,143,-19,123],2);
    p(bore,[-12,116,12,116,11,139,-11,139]);
  });

  // Deep concave wells with a cold blue lip and a reflected gleam at the bottom.
  const wells=new Map();
  function chamber(r){
    if(wells.has(r))return wells.get(r);
    const image=sprite(28,28,g=>{
      disk(g,14,14,r+1,ink);
      band(g,14,14,r,2,steel,true);
      disk(g,14,14,r-2,navy);
      disk(g,14,13,r-3,bore);
      pixel(g,12,14+r-3,5,1,slate);
    });
    wells.set(r,image);
    return image;
  }
  const drum=sprite(96,96,g=>{
    const x=48,y=48;
    disk(g,x,y+3,39,ink);
    disk(g,x,y+2,38,slate);
    band(g,x,y+2,38,4);
    disk(g,x,y,39,ink);
    band(g,x,y,37,3);
    disk(g,x,y,34,navy);
    disk(g,x,y,33,slate);
    band(g,x,y,33,20,steel);
    disk(g,x,y,32,blue);
    band(g,x,y,32,17,[navy,blue,slate,slate,pewter,pewter,steel[4],silver]);
    disk(g,x,y,15,coal);
    disk(g,x,y,14,ink);
    band(g,x,y,13,2,brass);
    disk(g,x,y,10,slate);
    for(let i=0;i<8;i++){
      const a=i*tau/8;
      path(g,[arc(x,y,7,a),arc(x,y,10,a)],ink,2);
    }
    disk(g,x,y,7,ink);
    band(g,x,y,6,3,steel);
    disk(g,x,y,3,navy);
  });
  const barrel=sprite(100,94,g=>{
    const {p,l,d}=tools(g,(x,y)=>raw(50+x,y));
    // Spur behind the sight blade, gold trim on the two shoulders.
    for(const side of [-1,1]){
      const t=tools(g,(x,y)=>raw(50+side*x,y));
      t.p(coal,[6,13,18,12,26,19,29,34,22,38,13,24],2);
      t.p(pewter,[8,14,18,14,25,20,24,23,14,19]);
      t.l(gold,2,9,14,17,14,23,19);
    }
    p(slate,[-7,24,-6,10,-4,7,4,7,6,10,7,24],2);
    p(silver,[-5,19,-4,9,0,8,0,17]);
    l(frost,1,-4,9,1,9);
    d(ink,3,0,10);
    d(orange,2,0,10);
    d(ivory,1,-1,9);
    // Muzzle silhouette and restrained brass detailing.
    d(ink,30,0,M);
    band(g,50,M,28,5);
    d(coal,24,0,M);
    band(g,50,M,24,2,brass);
    d(ink,21,0,M);
    band(g,50,M,20,3,steel,true);
    d(bore,17,0,M);
    for(let i=0;i<8;i++){
      const a=tau*i/8+.15;
      path(g,[arc(50,M,16,a),arc(50,M,14,a+.17),arc(50,M,12,a+.44)],i>1&&i<5?slate:blue,2);
    }
    d('#080714',11,0,M);
    l(frost,2,-19,23,-13,19,-9,18);
    l(silver,1,20,60,15,64,10,66);
  });

  // Four fingers come from the viewer's left. The lower three wrap around
  // the grip and stay planted when the index bends inside the guard.
  const fingers=sprite(W,H,g=>{
    const {p,l}=tools(g);
    // Little finger. The shortest knuckle tucks under the ring finger.
    p(wine,[-38,155,-31,151,2,152,11,155,14,161,11,167,3,170,-19,171,-32,168,-38,163],2);
    p(leather,[-37,156,-30,153,6,154,12,160,10,165,3,167,-19,169,-31,166,-37,162]);
    p(shade,[-36,157,-30,153,6,155,10,159,8,163,-7,164,-21,166,-30,164,-35,161]);
    p(sand,[-34,157,-27,154,3,155,7,158,0,161,-13,160,-23,163,-31,161]);
    l(cream,1,-31,158,-25,157,-21,157);
    l(chestnut,2,-18,157,-20,161,-19,165);
    l(leather,1,-3,157,0,160,0,164);
    // Ring finger. Bent joint and pad sit higher on the left edge.
    p(wine,[-45,144,-40,138,-27,137,9,139,16,144,17,150,12,155,-7,157,-27,159,-40,156,-45,151],2);
    p(leather,[-44,144,-38,139,7,140,14,144,16,149,10,154,-11,155,-26,157,-39,154,-44,150]);
    p(shade,[-43,145,-37,139,-26,140,7,142,13,145,13,150,7,152,-14,153,-26,155,-38,152,-42,149]);
    p(sand,[-41,145,-35,140,-26,141,8,143,11,146,7,149,-12,149,-23,151,-32,152,-40,149]);
    p(cream,[-39,145,-34,142,-27,143,-30,145,-36,147]);
    l(cream,1,-18,144,-9,144,-4,145);
    l(chestnut,2,-23,143,-26,148,-24,153);
    l(leather,1,-21,145,-23,148,-22,150);
    l(chestnut,1,-6,144,-3,148,-4,153);
    l(wine,1,10,152,13,149);
    // Middle finger, braced directly underneath the trigger guard.
    p(wine,[-48,128,-42,121,-26,120,-13,123,11,126,18,131,19,137,13,143,-1,144,-19,142,-34,144,-44,141,-48,136],2);
    p(leather,[-47,129,-40,122,-28,121,-9,126,12,128,17,132,17,137,11,141,1,142,-20,140,-34,142,-44,139,-47,135]);
    p(shade,[-46,129,-40,123,-27,123,-15,126,9,128,16,132,14,138,0,140,-19,137,-33,140,-43,137,-46,134]);
    p(sand,[-44,129,-38,124,-27,124,-9,128,7,130,11,133,5,136,-18,134,-34,137,-43,134]);
    p(cream,[-43,130,-37,126,-29,126,-32,129,-40,132]);
    l(chestnut,2,-26,126,-29,131,-27,137);
    l(leather,1,-23,128,-25,131,-24,134);
    l(cream,1,-22,130,-17,130,-13,132);
    l(chestnut,2,-8,135,-7,139);
    l(wine,1,-42,136,-36,139,-32,139);
  });
  const gestures=[];
  function grip(pull){
    ctx.drawImage(fingers,0,0);
    const k=round(pull*8);
    if(!gestures[k])gestures[k]=sprite(80,50,g=>paintGrip(g,k));
    ctx.drawImage(gestures[k],X-54,96);
  }
  function paintGrip(g,k){
    const {p,l}=tools(g,(x,y)=>raw(54+x,y-96));
    // One joint stays over the other knuckles. The fingertip and trigger
    // recede together in the darker opening, behind the front of the guard.
    const u=round(k*.5),v=126-round(k*.375);
    p(blue,[-17,110,17,110,19,125,15,135,8,140,-10,140,-18,131],2);
    p(bore,[-15,114,15,114,15,130,9,136,-9,136,-15,129]);
    p(chestnut,[2,111,10,110,u+9,v-3,u+7,v+3,u+2,v+6,u-4,v+6,u,v],1);
    p(gold,[2,113,8,113,u+7,v-3,u+5,v+2,u+1,v+5,u-2,v+5,u,v]);
    l(ivory,1,5,116,u+5,v-3,u+3,v+1,u,v+4);
    p(wine,[-49,113,-43,105,-35,102,-24,106,-12,114,u-5,v-7,u,v-4,u+1,v+2,u-3,v+6,u-9,v+7,-24,126,-34,124,-42,126,-49,121],2);
    p(leather,[-48,114,-42,106,-35,104,-25,107,-11,116,u-5,v-6,u,v-3,u,v+2,u-4,v+5,u-10,v+5,-28,122,-42,124,-48,120]);
    p(shade,[-47,113,-41,107,-35,105,-25,109,-12,117,u-5,v-5,u-1,v-2,u-2,v+2,u-7,v+3,-26,120,-34,121,-42,122,-47,118]);
    p(sand,[-46,113,-39,107,-33,107,-22,113,-12,118,u-6,v-5,u-3,v-2,u-7,v,-25,117,-35,119,-44,118]);
    l(cream,2,-44,113,-39,109,-35,109);
    l(cream,1,-27,112,-22,115);
    l(chestnut,2,-29,109,-32,115,-32,119);
    l(leather,1,-26,112,-29,118);
    l(chestnut,1,u-10,v-4,u-12,v,u-11,v+4);
    // The front edge frames the curled index without covering its knuckle.
    l(ink,8,-17,112,-18,127,-14,135,-8,138,8,138,15,134,18,127,17,112);
    l(blue,6,-17,112,-18,127,-14,135,-8,138,8,138,15,134,18,127,17,112);
    l(pewter,4,-17,113,-18,127,-14,134,-8,137,8,137,14,134,17,127,17,114);
    l(silver,2,-17,115,-17,127,-13,133,-7,136,7,136);
    l(frost,1,-17,123,-17,127,-15,130);
    l(gold,1,-14,114,-14,127,-10,132,-6,134,7,134,13,130,14,120);
  }
  // The hinge has a fixed pivot. The cylinder centre moves on a single arc,
  // so the connecting arm, hole and hand can share exact coordinates.
  const hinge=[X-48,112], armLength=Math.hypot(48,32), rest=Math.atan2(48,32);
  function crane(x,y){
    const {l,screw}=tools(ctx,raw);
    l(ink,15,132,102,...hinge,x,y);
    l(blue,11,132,102,...hinge,x,y);
    l(pewter,7,132,101,112,111,x,y-1);
    l(steel[5],2,132,99,112,109,x,y-3);
    l(gold,2,128,107,112,114,x,y+2);
    disk(ctx,...hinge,9,ink);
    disk(ctx,...hinge,7,slate);
    screw(...hinge,5);
  }
  const cases=new Map();
  function cartridge(r){
    if(cases.has(r))return cases.get(r);
    const result=sprite(36,36,g=>{
      disk(g,18,18,r+1,ink);
      disk(g,18,18,r,chestnut);
      band(g,18,18,r,Math.max(2,r-3),brass);
      disk(g,18,18,Math.max(3,round(r*.68)),gold);
      band(g,18,18,Math.max(3,round(r*.66)),1,brass,true);
      const base=Math.max(2,round(r*.36));
      disk(g,18,18,base+1,wine);
      disk(g,18,18,base,steel[4]);
      disk(g,17,17,base-1,steel[6]);
      pixel(g,16,16,2,1,ivory);
    });
    cases.set(r,result);
    return result;
  }
  function cap(x,y,r){
    ctx.drawImage(cartridge(r),round(x)-18,round(y)-18);
  }
  // A second glove pinches the brass token between two independently moving
  // fingers. The glint at insertion uses the same hole centre as the moving dial.
  const loader=sprite(115,108,g=>{
    const {p,l,screw}=tools(g,(x,y)=>raw(x+88,y+29));
    p(blue,[-85,46,-68,30,-27,47,-25,67,-36,75,-78,75,-85,66],2);
    p(pine,[-83,46,-69,32,-28,49,-28,62,-77,53]);
    l(gold,3,-82,44,-71,39,-29,61);
    screw(-63,62,4);
    p(leather,[-67,35,-62,18,-52,6,-44,-7,-31,-17,-9,-16,1,-11,0,-4,-9,5,6,9,14,25,7,39,-4,49,-27,57,-48,49],2);
    p(shade,[-63,33,-58,15,-42,-4,-32,-13,-10,-12,-4,-8,-20,4,6,13,11,24,-1,40,-23,48,-48,42]);
    p(sand,[-62,24,-46,3,-35,-4,-26,-5,-24,3,-39,12,-48,30]);
    l(cream,2,-54,16,-47,8,-38,2);
    // Crooked fingers behind the cartridge.
    for(const [x,y] of [[-20,35],[-10,25],[-5,13]]){
      p(leather,[x-6,y-2,x+7,y-4,x+15,y+1,x+14,y+10,x+7,y+13,x-4,y+9],2);
      p(shade,[x-4,y,x+7,y-3,x+13,y+1,x+10,y+7,x+2,y+9,x-3,y+5]);
      l(sand,2,x+2,y-1,x+8,y);
    }
    p(shade,[-50,5,-40,-8,-28,-17,-11,-19,2,-15,6,-10,4,-5,-3,-3,-16,-5,-25,0,-30,6,-43,12],2);
    p(sand,[-47,2,-36,-9,-27,-15,-12,-17,1,-14,5,-9,0,-7,-16,-10,-30,-6,-40,6]);
    l(cream,2,-33,-11,-23,-15,-16,-15);
    l(chestnut,2,-14,-15,-16,-11,-15,-7);
    l(wine,1,-20,-13,-21,-8);
  });
  const thumb=sprite(78,61,g=>{
    const {p,l}=tools(g,(x,y)=>raw(x+61,y+10));
    p(leather,[-54,31,-50,15,-42,7,-29,5,-18,7,-8,3,1,4,7,10,5,17,-3,22,-22,27,-32,39,-44,38],2);
    p(shade,[-51,31,-47,14,-39,8,-24,10,-15,9,-7,5,1,6,5,11,-1,17,-18,21,-29,29,-36,37]);
    p(sand,[-46,22,-44,13,-39,10,-27,12,-19,12,-12,7,-2,7,1,11,-9,15,-26,18,-35,24]);
    l(cream,2,-43,14,-35,12,-29,14);
    l(wine,1,-14,11,-11,14,-10,19);
    l(chestnut,2,-34,17,-31,19,-30,23);
    l(rust,1,-37,18,-35,22);
  });

  const alignment=s=>s.phase==='picked'?s.target:s.opened-1;
  function wheel(state,t,rotation,reload){
    const {slots}=state;
    const opening=reload?.opening??0;
    const a=rest-opening*2.20;
    const [x,y]=arc(...hinge,armLength,a);
    const n=tau/slots, r=Math.min(10,Math.floor(24*Math.sin(Math.PI/slots)-1));
    const zoom=1+opening*.16;
    const loadSlot=Math.floor(slots/2);
    const loadAngle=n*loadSlot;
    if(reload)rotation=tau*reload.spin;
    if(opening>0)crane(x,y);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(zoom,zoom);
    ctx.drawImage(drum,-48,-48);
    // Stable angular order prevents one-pixel rounding changes after a full turn.
    for(let position=0;position<slots;position++){
      const angle=n*position+rotation;
      const [u,v]=arc(0,0,24,angle);
      ctx.drawImage(chamber(r),u-14,v-14);
      if(position===loadSlot && reload?.brass){
        ctx.globalAlpha=reload.brass;
        cap(u,v,r-1);
        ctx.globalAlpha=1;
      }
      const gap=angle+n*.5;
      const notch=arc(0,0,34,gap);
      path(ctx,[arc(0,0,31,gap),notch],ink,3);
      path(ctx,[arc(0,0,32,gap),notch],pewter,1);
      disk(ctx,...arc(0,0,17,gap),1,steel[4]);
    }
    // The witness mark moves with the dial, even when every well is empty.
    const mark=Math.PI+n*state.opened+rotation;
    if(reload?.spin>0 && reload.spin<1){
      const tail=.58*Math.sin(Math.PI*reload.spin);
      for(let i=0;i<9;i++){
        path(ctx,[arc(0,0,35,mark-tail*i/9),arc(0,0,35,mark-tail*(i+1)/9)],brass[6-(i>>1)],2);
      }
    }
    ctx.globalAlpha=1-opening;
    path(ctx,[arc(0,0,35,mark-.05),arc(0,0,35,mark+.05)],chestnut,3);
    path(ctx,[arc(0,0,35,mark-.05),arc(0,0,35,mark+.05)],honey,2);
    ctx.restore();
    if(reload&&t>=reloadTimes.open&&t<reloadTimes.withdraw){
      const {travel}=reload;
      const seat=range(t,755,reloadTimes.insert);
      const [u,v]=arc(0,0,24,loadAngle);
      const px=round(x+u*zoom),py=round(y+v*zoom);
      const handX=round(px-travel*106), handY=round(py+travel*77);
      ctx.drawImage(loader,handX-88,handY-29);
      if(t<reloadTimes.insert){
        const tube=round(16*(1-seat)),width=round(13+(r-1-13)*seat);
        if(tube){
          const {l}=tools(ctx,raw),u=handX+tube,v=handY-tube;
          const rim=round(width*.67);
          const slab=(h,c)=>shape(ctx,[[handX-h,handY-h],[u-h,v-h],[u+h,v+h],[handX+h,handY+h]],c);
          disk(ctx,u,v,width,ink);
          disk(ctx,u,v,width-2,chestnut);
          slab(rim+1,ink);
          slab(rim,chestnut);
          slab(rim-2,orange);
          l(honey,4,handX-3,handY-3,u-3,v-3);
          l(ivory,2,handX-4,handY-4,u-4,v-4);
          l(wine,2,u-rim,v-rim,u+rim,v+rim);
          l(gold,2,u-rim,v-rim+2,u+rim-2,v+rim);
        }
        cap(handX,handY,width);
      }
      ctx.drawImage(thumb,handX-61,handY-10+round(range(t,950,1100)*10));
      const glimmer=round(4*Math.sin(Math.PI*range(t,880,1140)));
      glint(ctx,px+9,py-7,glimmer);
    }
  }

  const puff=sprite(36,30,g=>{
    for(const [x,y,r] of [[10,16,8],[18,12,10],[25,17,8],[16,20,7]])disk(g,x,y,r,pewter);
    for(const [x,y,r] of [[10,14,7],[18,11,9],[25,16,7]])disk(g,x,y,r,silver);
    disk(g,18,10,7,steel[6]);
    disk(g,11,14,5,steel[6]);
    disk(g,16,8,4,frost);
  });
  function muzzleEffects(progress,y){
    const t=clamp(progress);
    if(t===1)return;
    const {l}=tools(ctx,raw);
    const flare=1-range(t,.16,.52);
    if(flare>0){
      // Foreshortened, hand-pixelled flash, wide rather than tall.
      for(const [size,color] of [[1,rust],[.89,orange],[.73,honey],[.48,ivory],[.27,'#fff']]){
        const points=Array.from({length:24},(_,i)=>{
          const a=i*tau/24+t*.5;
          const r=flare*size*(i%2?.45:.77+(i%5)*.057);
          return raw(X+78*Math.sin(a)*r,y-38*Math.cos(a)*r);
        });
        shape(ctx,points,color);
      }
    }
    const smoke=range(t,.11,.39)*(1-range(t,.55,.99));
    if(smoke>.03){
      const travel=1-(1-t)**1.7;
      ctx.save();
      for(let i=0;i<10;i++){
        const sign=i%2===0?1:-1;
        const x=round(X+sign*(26+13*(i>>1))*travel);
        const py=round(y+Math.sin(i*2.7)*17*travel+16-21*t);
        const h=round((15+7*(i%4))*smoke);
        if(h<3)continue;
        ctx.globalAlpha=smoke*(.65-.035*i);
        ctx.drawImage(puff,x-h,py-(h>>1),2*h,h);
      }
      ctx.restore();
    }
    if(t<.83){
      const reach=1-(1-t)**3;
      for(let i=0;i<26;i++){
        const a=i*tau/26+.1;
        const dx=Math.sin(a)*(86+(i%4)*14), dy=Math.cos(a)*(26+(i%4)*4);
        const p=f=>raw(X+dx*f,y+dy*f+48*t*t);
        l(gold,2,...p(reach),...p(reach-(.84-t)*.18));
        l(ivory,1,...p(reach),...p(reach-(.84-t)*.12));
      }
    }
  }
  function render(state,elapsed=0,kind='',distance=0){
    const spin=kind==='spin', draw=kind==='draw';
    const t=elapsed-(draw&&state.mode==='quick'?1000:0);
    const fired=draw&&t>=510, hit=state.phase==='picked';
    const kick=fired?(1-range(t,510,752))*(hit?1:.28):0;
    const cock=draw?range(elapsed,0,220)*(1-range(t,451,510)):0;
    const pull=draw?range(t,318,465)*(1-range(t,560,817)):0;
    const reload=spin?revolverReload(elapsed):null;
    const turn=draw?range(elapsed,40,state.mode==='quick'?1390:374):0;
    const rotation=fired?0:distance*turn;
    const latch=elapsed-reloadTimes.shut;
    const slide=spin&&latch>=0?round(2*Math.sin(latch/17)*(1-range(latch,0,90))):0;
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.translate(slide,0);
    ctx.drawImage(spur,X-22,3+round(cock*11));
    ctx.drawImage(foundation,0,0);
    grip(pull);
    wheel(state,elapsed,rotation,reload);
    ctx.save();
    const zoom=1+kick*.29;
    ctx.translate(X,1);
    ctx.scale(zoom,zoom);
    ctx.drawImage(barrel,-50,0);
    ctx.restore();
    glint(ctx,X-19,25,2);
    ctx.restore();
    if(fired&&hit)muzzleEffects((t-510)/350,round(M*zoom+1));
    if(fired&&!hit&&t<700){
      const size=round(Math.sin((t-510)*Math.PI/190)*7);
      const {l}=tools(ctx,raw);
      for(const i of [-1,1]){
        l(honey,2,X+i*40,39,X+i*(41+size),35);
        l(ivory,2,X+i*35,33,X+i*(36+size),27);
      }
    }
  }
  const spinCues=[[0,'open'],[reloadTimes.insert,'insert'],[reloadTimes.shut,'snap'],
    ...[116,233,325,410,502,644].map(offset=>[reloadTimes.rotate+offset,'ratchet'])];
  let frame=null, finish, destroyed=false;
  function show(state){
    finish?.(false);
    if(!destroyed)render(state);
  }
  function play(before,after,kind){
    finish?.(false);
    if(destroyed)return Promise.resolve();
    const spin=kind==='spin', quick=!spin&&after.mode==='quick';
    const outcome=after.phase==='picked'?'pop':'click';
    const duration=spin?reloadTimes.end:quick?1860:860;
    const delay=quick?1000:0;
    const ticks=quick?[100,162,232,310,400,505,630,765,916,1085,1290]:[250];
    const cues=spin?spinCues:[[0,'cock'],...ticks.map(t=>[t,'ratchet']),[445+delay,'trigger'],[510+delay,outcome]];
    const steps=after.slots;
    const shift=(alignment(after)-alignment(before)+steps)%steps;
    const distance=tau*(spin?2:(quick?2:0)+shift/steps);
    const cue=name=>{try{onCue?.(name);}catch{/* Silent operation. */}};
    if(doc.hidden||reduced?.matches||before.slots!==steps){
      show(after);
      if(!doc.hidden)cue(spin?'snap':outcome);
      return Promise.resolve();
    }
    const start=win.performance.now();
    return new Promise(resolve=>{
      let next=0;
      const onHide=()=>{if(doc.hidden)finish(true);};
      finish=paint=>{
        if(frame!==null)win.cancelAnimationFrame(frame);
        doc.removeEventListener('visibilitychange',onHide);
        frame=null;
        finish=undefined;
        if(paint)render(after);
        resolve();
      };
      function step(now){
        const elapsed=Math.max(0,now-start);
        if(elapsed>=duration||reduced?.matches)return finish(true);
        while(next<cues.length&&elapsed>=cues[next][0])cue(cues[next++][1]);
        // Reset the old index mark only once it is out of view.
        const state=elapsed>=(spin?reloadTimes.open:510+delay)?after:before;
        render(state,elapsed,kind,distance);
        frame=win.requestAnimationFrame(step);
      }
      doc.addEventListener('visibilitychange',onHide);
      step(start);
    });
  }
  function destroy(){
    finish?.(false);
    destroyed=true;
    wells.clear();
    cases.clear();
    gestures.length=0;
  }
  return {show,play,destroy};
}
