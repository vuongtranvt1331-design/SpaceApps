// All geometry is rasterised on the same small grid. Only the wooden dial and its
// tokens move. The brass housing, glass highlights, badge and pointer stay put.
export function createStage(canvas) {
  const SIZE = 216, X = 108, Y = 109, orbit = 58, turn = Math.PI * 2;
  const ink = '#2b192e', edge = '#491f2d', dark = '#772f26', copper = '#bf5125';
  const amber = '#ed872e', gold = '#ffbb3c', lemon = '#ffe36c', shine = '#fff9ca';
  const jade = '#145560', pool = '#097f80', aqua = '#29c3ad', mint = '#92ffe1';
  const brass = [dark, copper, amber, gold, lemon, shine];
  const doc = canvas.ownerDocument, win = doc.defaultView;
  const reduced = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  canvas.width = canvas.height = SIZE;
  canvas.style.imageRendering = 'pixelated';
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  function sprite(size, paint) {
    const layer = doc.createElement('canvas');
    layer.width = layer.height = size;
    const g = layer.getContext('2d');
    g.imageSmoothingEnabled = false;
    paint(g);
    return layer;
  }
  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  // Scanline fills keep the bevels, star tips and lettering free of fuzzy edges.
  function disk(g, x, y, r, color) {
    for (let j = -r; j <= r; j++) {
      const half = Math.floor(Math.sqrt((r+.32)**2 - j*j));
      rect(g, x - half, y + j, half * 2 + 1, 1, color);
    }
  }
  function polygon(g, vertices, color) {
    const ys = vertices.map(p => p[1]);
    const bottom = Math.max(...ys);
    for (let y = Math.min(...ys); y <= bottom; y++) {
      const xs = [];
      vertices.forEach(([x1, y1], i) => {
        const [x2, y2] = vertices[(i + 1) % vertices.length];
        if (y1 === y2 || y < Math.min(y1,y2) || y > Math.max(y1,y2)) return;
        xs.push(Math.round(x1 + (y - y1) * (x2 - x1) / (y2 - y1)));
      });
      if (xs.length) rect(g, Math.min(...xs), y, Math.max(...xs) - Math.min(...xs) + 1, 1, color);
    }
  }
  function radial(x, y, radius, angle) {
    return [x + Math.round(radius * Math.sin(angle)), y - Math.round(radius * Math.cos(angle))];
  }
  // Draw a textured annulus in runs of matching pixels. Used only when baking sprites.
  function ring(g, x, y, outer, inner, paint) {
    for (let j = -outer; j <= outer; j++) {
      const end = Math.floor(Math.sqrt((outer+.32)**2 - j*j));
      const start = Math.abs(j) >= inner ? 0 : Math.round(Math.sqrt(inner * inner - j * j));
      for (const side of [-1, 1]) {
        let from = start, last;
        for (let i = start; i <= end + 1; i++) {
          const color = i <= end && paint(side * i, j, Math.sqrt(i*i + j*j));
          if (color !== last) {
            if (last) rect(g, x + (side < 0 ? 1-i : from), y + j, i-from, 1, last);
            from = i;
            last = color;
          }
        }
      }
    }
  }
  function bevel(g, x, y, radius, width) {
    ring(g, x, y, radius, radius - width, (dx, dy, r) => {
      const light = (-0.6*dx - 0.8*dy) / r;
      const face = Math.round((light + 1) * 1.5);
      const glint = Math.abs(dx - 0.44*dy) < radius * 0.10;
      const shade = r >= radius - 1 ? face + 1 : r < radius - width + 1.25 ? 3-face : face;
      return brass[Math.min(5, shade + (glint ? 2 : 0))];
    });
  }
  function sparkle(g, x, y, r) {
    rect(g, x-r, y, r*2+1, 1, lemon);
    rect(g, x, y-r-1, 1, r*2+3, lemon);
    rect(g, x-1, y-1, 3, 3, shine);
    rect(g, x, y, 1, 1, '#fff');
  }
  function stud(g, x, y, color = gold, light = shine) {
    disk(g, x, y + 1, 3, edge);
    disk(g, x, y, 2, color);
    rect(g, x-1, y-1, 2, 1, light);
    rect(g, x-1, y, 1, 1, light);
  }
  function jewel(g, x, y, r) {
    const diamond = (size, color) => polygon(g, [[x, y-size],[x+size, y],[x, y+size],[x-size, y]], color);
    diamond(r+1, ink);
    diamond(r, jade);
    diamond(r-1, aqua);
    polygon(g, [[x-r+1,y],[x,y-r+1],[x,y]], mint);
    rect(g, x-1, y-1, 2, 1, shine);
  }
  function star(g, x, y, r, badge) {
    const corner = (i, scale) => radial(x, y, scale * (i % 2 ? 0.49 : 1), i * turn / 10);
    const facets = [shine, amber, gold, copper, lemon, amber, gold, lemon, amber, shine];
    const vertices = Array.from({length:10}, (_, i) => corner(i, r));
    for (let i = 0; i < 10; i++) {
      polygon(g, [[x,y+2], corner(i,r+3), corner(i+1,r+3)], ink);
    }
    for (let i = 0; i < 10; i++) {
      polygon(g, [[x,y], vertices[i], vertices[(i+1)%10]], facets[i]);
    }
    if (badge) {
      vertices.forEach(([tx,ty],i) => {
        if (i%2 === 0) stud(g,tx,ty,lemon);
      });
      jewel(g,x,y,5);
    }
  }

  const housing = sprite(SIZE, g => {
    // Ribbed edge under the front lip.
    disk(g, X, Y+6, 99, ink);
    disk(g, X, Y+5, 97, edge);
    ring(g, X, Y+4, 96, 87, (u,v) => {
      const rib = Math.cos(Math.atan2(u,v)*60);
      return rib > 0.65 ? dark : rib < -0.6 ? copper : '#963b28';
    });
    disk(g, X, Y, 99, ink);
    bevel(g, X, Y, 96, 5);
    disk(g, X, Y, 91, edge);
    disk(g, X, Y, 90, '#92392a');
    bevel(g, X, Y, 86, 3);
    disk(g, X, Y, 83, ink);
    // Turquoise cabochons and polished brass studs in a recessed copper channel.
    for (let i = 0; i < 32; i++) {
      const [x,y] = radial(X, Y, 89, turn * i / 32);
      if (i % 4 === 0) jewel(g, x, y, 4);
      else if (i % 2 === 0) stud(g, x, y);
      else {
        rect(g, x-1,y,3,2,edge);
        rect(g, x-1,y-1,3,2,gold);
      }
    }
  });
  function woodenDial(slots) {
    return sprite(SIZE, g => {
      const grain = ['#7a3029','#8e3829','#a5452d','#b3512e','#c06033'];
      const step = turn / slots;
      ring(g, X, Y, 81, 24, (u,v,r) => {
        const theta = Math.atan2(u,-v);
        const along = Math.round(theta / step) * step - theta;
        const across = Math.abs(along);
        const seam = (step/2 - across)*r;
        if (seam < 1.5) return edge;
        if (seam < 2.5) return along < 0 ? copper : '#63252b';
        if (r > 78) return dark;
        const fibre = Math.sin(along*r*0.65 + 1.3*Math.sin(r/7 + along*9));
        const streak = Math.sin(4*r*along + Math.sin(r/5));
        const tone = Math.round(2 + fibre + 0.5 * streak - 0.8*Math.cos(r/11));
        return grain[Math.max(0, Math.min(4,tone))];
      });
      for (let i = 0; i < slots; i++) {
        const a = (i+0.5) * step;
        const point = (r,w) => radial(X,Y,Math.hypot(r,w),a+Math.atan2(w,r));
        const plate = (start,end,w,color) => polygon(g, [point(start,0), point(69,w), point(end,0), point(69,-w)], color);
        // Wider panels have room for two engraved wings around each concho.
        if (slots <= 4) {
          for (const sign of [-1,1]) {
            const extent = [0,0,39,25,14][slots];
            const p = (r,w) => point(r,sign*w*extent);
            for (const [root, reach, tip] of [[56,0.72,47],[61,0.9,55],[66,1,65]]) {
              polygon(g,[p(root-6,0),p(root-4,.33),p(tip,reach),p(root+2,.27),p(root+2,0)],edge);
              polygon(g,[p(root-4,.04),p(tip,reach*.87),p(root+.5,.2),p(root,.04)],amber);
              polygon(g,[p(root-4,.04),p(tip,reach*.87),p(root-2,.21)],lemon);
            }
            if (slots <= 3) jewel(g,...p(42,.36),3);
          }
        }
        plate(50,81,6,edge);
        plate(54,80,4,gold);
        polygon(g, [point(54,0), point(69,4), point(80,0)], copper);
        jewel(g,...point(69,0),3);
        if (slots < 8) stud(g,...point(42,0));
      }
    });
  }

  const hub = sprite(SIZE, g => {
    disk(g,X,Y+2,32,ink);
    disk(g,X,Y,32,ink);
    bevel(g,X,Y,30,4);
    disk(g,X,Y,26,edge);
    disk(g,X,Y,25,jade);
    disk(g,X,Y+1,23,pool);
    for (let i = 0; i < 10; i++) {
      const a = turn*i/10;
      polygon(g, [[X,Y],radial(X,Y,23,a-0.11),radial(X,Y,23,a+0.11)], '#1ba395');
      if (i%2) disk(g,...radial(X,Y,21,a),1,mint);
    }
    star(g,X,Y,21,true);
    sparkle(g,X-12,Y-12,3);
  });
  const pointer = sprite(SIZE, g => {
    const poly = (points,color) => polygon(g,points.map(([x,y]) => [X+x,y]),color);
    poly([[-14,5],[-9,1],[9,1],[14,5],[14,13],[0,36],[-14,13]], ink);
    poly([[-11,6],[-8,4],[8,4],[11,6],[11,13],[0,32],[-11,13]], gold);
    poly([[-11,6],[-8,4],[8,4],[11,6],[11,8],[-11,8]], shine);
    poly([[0,32],[11,13],[11,8],[0,10]], copper);
    poly([[-9,9],[9,9],[0,27]], edge);
    poly([[-7,10],[7,10],[0,24]], '#ea3929');
    poly([[-7,10],[0,10],[0,23]], '#ff8150');
    stud(g,X,11,lemon);
  });

  function token(radius, status) {
    const r = radius, size = r*2 + 7;
    return sprite(size,g => {
      const c = r+3;
      const open = status === 'open', prize = status === 'prize';
      disk(g,c,c+2,r,ink);
      disk(g,c,c,r,ink);
      if (open) {
        disk(g,c,c,r-2,'#633131');
        disk(g,c,c-1,r-4,ink);
        disk(g,c,c+1,r-6,'#442338');
        rect(g,c-5,c-1,11,3,'#a46250');
        rect(g,c-4,c-1,9,1,'#dd9761');
        return;
      }
      const rim = r >= 21 ? 5 : 4;
      bevel(g,c,c,r-2,rim-2);
      const face = r-rim-1;
      disk(g,c,c,face,ink);
      disk(g,c,c,face-1,prize ? '#872834' : jade);
      disk(g,c,c-1,face-2,prize ? '#c7362d' : pool);
      disk(g,c,c-2,face-3,prize ? '#ee5530' : '#0e9994');
      const lip = face-3;
      for (let i = 0; i <= 12; i++) {
        const [x,y] = radial(c,c-1,lip,-1.4+i/9);
        rect(g,x,y,2,2,prize ? shine : aqua);
      }
      rect(g,c-Math.round(lip*.68),c-Math.round(lip*.7)-1,3,2,prize ? shine : mint);
      if (prize) {
        star(g,c,c,face > 12 ? face-4 : face-2,false);
        if (face >= 14) sparkle(g,c-1,c-4,2);
        return;
      }
      const glyph = face >= 14
        ? ['0111110','1100011','1100011','0000111','0001110','0011000','0011000','0000000','0011000','0011000']
        : ['01110','11011','00011','00110','00100','00000','00100'];
      for (const shadow of [true,false]) {
        glyph.forEach((row,j) => {
          for (let i = 0; i < row.length; i++) {
            if (row[i] === '1') rect(g,c-row.length+2*i+(shadow?1:0),c-glyph.length+2*j+(shadow?2:0),2,2,
              shadow ? ink : j < glyph.length-2 ? shine : lemon);
          }
        });
      }
    });
  }

  let art, frame = null, finish, destroyed = false;
  function prepare(slots) {
    if (art?.slots === slots) return;
    const radius = Math.min(23, Math.floor(orbit*Math.sin(Math.PI/slots)-2));
    art = {slots, radius, wood:woodenDial(slots),
      closed:token(radius,'closed'), open:token(radius,'open'), prize:token(radius,'prize')};
  }
  const alignment = state => state.phase === 'picked' ? state.target : state.opened-1;
  function paint(state, offset=0, burst=0, lift=0) {
    const {slots, mode, opened, phase, target} = state;
    const step = turn / slots;
    const picked = phase === 'picked';
    prepare(slots);
    ctx.clearRect(0,0,SIZE,SIZE);
    ctx.drawImage(housing,0,0);
    if (offset) {
      ctx.save();
      ctx.translate(X,Y);
      ctx.rotate(offset);
      ctx.drawImage(art.wood,-X,-Y);
      ctx.restore();
    } else ctx.drawImage(art.wood,0,0);
    for (let i=0; i<slots; i++) {
      const a = step*(alignment(state)-i) + offset;
      const [x,y] = radial(X,Y,orbit,a);
      const prize = picked && target === i;
      const icon = prize ? art.prize : mode === 'step' && i < opened ? art.open : art.closed;
      ctx.drawImage(icon,x-art.radius-3,y-art.radius-3);
    }
    ctx.drawImage(hub,0,0);
    ctx.drawImage(pointer,0,-lift);
    sparkle(ctx,42,42,4);
    sparkle(ctx,183,166,3);
    if (picked && !offset) {
      sparkle(ctx,X-art.radius+2,Y-orbit-9,4);
      sparkle(ctx,X+art.radius-2,Y-orbit+6,3);
      if (burst) {
        for (let i=0; i<8; i++) {
          const a = (i+0.5)*turn/8;
          const [x,y] = radial(X,Y-orbit,art.radius + 3 + burst*17,a);
          const size = Math.round(3*Math.sin(Math.PI*burst));
          if (size) sparkle(ctx,x,y,size);
        }
      }
    }
  }
  function show(state) {
    finish?.(false);
    if (!destroyed) paint(state);
  }
  function play(before,after,kind) {
    finish?.(false);
    if (destroyed || reduced?.matches || doc.hidden || before.slots !== after.slots) {
      show(after);
      return Promise.resolve();
    }
    const spin = kind === 'spin', quick = after.mode === 'quick';
    const steps = after.slots;
    const shift = (alignment(after) - alignment(before) + steps) % steps;
    const distance = turn*((spin ? 1 : quick ? 2 : 0) + shift/steps);
    const duration = spin ? 800 : quick ? 1770 : 610;
    const end = spin ? 1 : quick ? .87 : .78;
    prepare(steps);
    const started = win.performance.now();
    return new Promise(resolve => {
      const onVisibility = () => {
        if (doc.hidden) finish(true);
      };
      finish = render => {
        if (frame !== null) win.cancelAnimationFrame(frame);
        frame = null;
        doc.removeEventListener('visibilitychange',onVisibility);
        if (render) paint(after);
        finish = undefined;
        resolve();
      };
      doc.addEventListener('visibilitychange',onVisibility);
      function tick(now) {
        const t = Math.max(0,(now-started)/duration);
        if (t >= 1 || reduced?.matches) return finish(true);
        if (t < end) {
          const p = t/end;
          const eased = spin || quick ? 1-(1-p)**3 : p*p*(3-2*p);
          const rotation = distance * eased;
          const lift = Math.round(Math.pow(Math.sin(rotation*steps/2),6));
          paint(spin && p > .15 ? after : before,rotation,0,lift);
        } else paint(after,0,(t-end)/(1-end));
        frame = win.requestAnimationFrame(tick);
      }
      frame = win.requestAnimationFrame(tick);
    });
  }
  function destroy() {
    finish?.(false);
    destroyed = true;
    art = null;
  }
  return {show,play,destroy};
}
