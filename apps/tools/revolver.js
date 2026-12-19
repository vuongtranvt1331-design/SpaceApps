// Pixel art for the head-on Western stage. The dial and both hands move on
// separate layers. No game state, student data or sounds are owned by the art.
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
  const smooth=x=>x*x*(3-2*x);
  const range=(t,a,b)=>smooth(clamp((t-a)/(b-a)));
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
    // Turned rosewood butt and back strap.
    p(wine,[-19,106,-23,130,-25,167,-21,175,21,175,25,167,23,130,19,106],2);
    p(rust,[-17,108,-22,163,-15,168,18,168,21,139,14,110],1);
    p(chestnut,[-11,125,-13,153,-18,163,-7,166,13,165,11,128]);
    for(const side of [-1,1]){
      l(orange,1,side*16,132,side*14,156,side*19,163);
      l(wine,2,side*11,133,side*8,159,side*11,165);
      l(gold,1,side*21,151,side*20,166);
    }
    p(pewter,[-24,164,-17,167,17,167,24,164,24,172,18,176,-18,176,-24,172],2);
    l(silver,2,-21,167,-16,169,18,169,22,167);
    l(slate,2,-17,174,17,174);
    p(gold,[-10,168,-7,165,7,165,10,168,9,174,-9,174],1);
    l(honey,2,-6,167,6,167);
    screw(0,170,2);
    // Rear panel of the leather glove and blue gauntlet cuff.
    p(pine,[38,107,53,103,67,111,77,136,81,165,71,174,42,174,26,162,31,131],2);
    p(blue,[59,110,65,114,75,140,79,164,71,172,36,172,45,154]);
    p(teal,[49,110,60,109,68,133,67,148,58,142]);
    p(slate,[61,120,68,126,75,148,74,160,67,150]);
    l(gold,3,52,110,60,130,61,151,50,163,36,168);
    l(honey,1,52,109,59,130,60,145);
    l(ink,2,67,122,70,145,65,158);
    screw(70,159,3);
    p(leather,[13,89,27,85,40,92,51,104,57,120,59,140,48,158,31,166,21,164,9,135],2);
    p(shade,[36,97,43,98,51,112,56,132,46,146,34,152,24,137]);
    p(sand,[47,109,51,121,53,132,48,127,43,117]);
    l(chestnut,2,39,106,45,117,48,131,40,148);
    l(wine,2,29,153,39,154,52,143);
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

  const gestures=[];
  function grip(pull){
    const k=round(pull*8);
    if(!gestures[k]){
      gestures[k]=sprite(100,72,g=>paintGrip(g,k/8));
    }
    ctx.drawImage(gestures[k],X-29,106);
  }
  function paintGrip(g,pull){
    const {p,l}=tools(g,(x,y)=>raw(29+x,y-106));
    // The index finger wraps into the guard from the right.
    const u=2-round(pull*8),v=130-round(pull*7);
    p(gold,[-4,110,5,110,4,v-4,u+3,v+6,u-4,v+9,u-8,v+6,u-4,v+3],1);
    l(ivory,1,-2,116,-1,v+2,u-4,v+6);
    p(leather,[47,110,54,119,54,133,42,145,24,145,12,v+8,u+1,v+5,u-1,v,u+2,v-6,u+11,v-9,31,115,37,110],2);
    p(shade,[50,116,52,124,47,134,41,138,30,139,u+4,v+3,u,v,u+4,v-6,u+14,v-8,33,116,42,113]);
    p(sand,[48,116,50,122,41,132,32,130,20,v-3,u+4,v-1,u+5,v-5,u+12,v-7,33,118,40,113]);
    l(cream,2,42,114,36,116,31,120);
    l(wine,2,28,119,24,125,24,131);
    l(chestnut,2,u+13,v-6,u+10,v-3,u+10,v);
    for(const [x,y,w] of [[-14,152,48],[-19,140,56]]){
      p(chestnut,[x,y+4,x+7,y-1,x+36,y,x+w,y+5,x+w+1,y+11,x+w-6,y+16,x+5,y+15,x,y+10],1);
      p(shade,[x+1,y+5,x+6,y,x+34,y+1,x+w,y+5,x+w-4,y+11,x+9,y+12,x+3,y+10]);
      p(sand,[x+3,y+4,x+9,y,x+34,y+1,x+w-6,y+5,x+33,y+7,x+8,y+8]);
      l(cream,1,x+9,y+2,x+25,y+2);
      l(chestnut,1,x+16,y+3,x+13,y+7,x+13,y+11);
      l(wine,1,x+31,y+4,x+33,y+8,x+32,y+11);
      l(leather,1,x+28,y+3,x+30,y+6);
    }
    // Foreground edge of the trigger guard.
    l(ink,9,-17,112,-19,133,-14,142,-7,145,7,145,15,141,18,132);
    l(blue,6,-17,112,-19,133,-14,142,-7,145,7,145,15,141,18,132);
    l(pewter,4,-18,115,-19,133,-14,141,-7,144,7,144,14,140,18,132);
    l(silver,2,-18,116,-18,132,-13,140,-6,143,6,143);
    l(frost,1,-18,126,-18,132,-16,135);
    l(gold,2,-15,116,-15,131,-11,138,-5,141,7,141,14,137);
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
  function wheel(state,t,opening,rotation,reloading){
    const {slots,target}=state;
    const a=rest-opening*2.20;
    const [x,y]=arc(...hinge,armLength,a);
    const n=tau/slots, r=Math.min(10,Math.floor(24*Math.sin(Math.PI/slots)-1));
    const zoom=1+opening*.16;
    // At full extension, the selected well is nearest the loading hand.
    // Its location is concealed again during the shuffle, before the frame closes.
    const swing=range(t,0,395);
    const loadAngle=2.78;
    const loadOffset=loadAngle-n*(alignment(state)-target);
    const spin=range(t,1220,1830);
    if(reloading)rotation=loadOffset*swing+(3*tau-loadOffset)*spin;
    if(opening>0)crane(x,y);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(zoom,zoom);
    ctx.drawImage(drum,-48,-48);
    // Stable angular order prevents one-pixel rounding changes after a full turn.
    for(let position=0;position<slots;position++){
      const i=(alignment(state)-position+slots)%slots;
      const angle=n*position+rotation;
      const [u,v]=arc(0,0,24,angle);
      ctx.drawImage(chamber(r),u-14,v-14);
      if(reloading&&i===target&&t>=940&&t<1550)cap(u,v,r-1);
      const gap=angle+n*.5;
      const notch=arc(0,0,34,gap);
      path(ctx,[arc(0,0,31,gap),notch],ink,3);
      path(ctx,[arc(0,0,32,gap),notch],pewter,1);
      disk(ctx,...arc(0,0,17,gap),1,steel[4]);
    }
    // The witness mark moves with the dial, even when every well is empty.
    if(!reloading||t>1900){
      const mark=Math.PI+n*state.opened+rotation;
      path(ctx,[arc(0,0,35,mark-.05),arc(0,0,35,mark+.05)],chestnut,3);
      path(ctx,[arc(0,0,35,mark-.05),arc(0,0,35,mark+.05)],honey,2);
    }
    ctx.restore();
    if(reloading&&t>=385&&t<1330){
      const travel=1-range(t,385,910)+range(t,998,1330);
      const seat=range(t,755,940);
      const [u,v]=arc(0,0,24,loadAngle);
      const px=round(x+u*zoom),py=round(y+v*zoom);
      const handX=round(px-travel*106), handY=round(py+travel*77);
      ctx.drawImage(loader,handX-88,handY-29);
      if(t<940){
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
    const open=spin?range(elapsed,0,395)*(1-range(elapsed,1770,2090)):0;
    const turn=draw?range(elapsed,40,state.mode==='quick'?1390:374):0;
    const rotation=fired?0:distance*turn;
    const snap=spin&&elapsed>2090?Math.sin((elapsed-2090)/27)*(1-range(elapsed,2090,2280)):0;
    const slide=round(snap*3);
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.translate(slide,0);
    ctx.drawImage(spur,X-22,3+round(cock*11));
    ctx.drawImage(foundation,0,0);
    grip(pull);
    wheel(state,elapsed,open,rotation,spin);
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
  const spinCues=[[0,'open'],[940,'insert'],...[1250,1310,1370,1450,1550,1670].map(t=>[t,'ratchet']),[2080,'snap']];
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
    const duration=spin?2280:quick?1860:860;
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
        const state=(spin?elapsed>=1:elapsed>=510+delay)?after:before;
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
