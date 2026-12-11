/* Double-buffered HiDPI compositor. Keyframes carry palette roles. */
(() => {
  'use strict';
  const {tokens:colors,mix:tone} = VizThemes;
  const duration = 280;
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (value,low,high) => Math.max(low,Math.min(high,value));
  const arc = Math.PI*2;
  const mono = 'Consolas, "Microsoft YaHei", monospace';
  const blend = (a,b,t) => !a || !b || a === b ? b ?? a : [a,b,t];
  const pigment = (value,text = false) => Array.isArray(value)
    ? tone(pigment(value[0],text),pigment(value[1],text),value[2])
    : text ? VizThemes.forText(value) : VizThemes.colors[value] ?? value;
  const short = value => Number.isFinite(value) && Math.abs(value) >= 100000 ? Number(value.toPrecision(4)).toExponential() : String(value ?? '·');
  function glyph(ctx,x,y,value,size,fill = colors.ink,align = 'center',max,weight = 500) {
    ctx.fillStyle = pigment(fill,true);
    ctx.font = `${weight} ${size}px ${mono}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (max) ctx.fillText(value,x,y,max);
    else ctx.fillText(value,x,y);
  }
  function ring(ctx,x,y,r,tint,width = 1) {
    ctx.beginPath(); ctx.arc(x,y,r,0,arc);
    ctx.strokeStyle = tint; ctx.lineWidth = width; ctx.stroke();
  }
  function flatNode(ctx,{x,y,r,stroke,value,label,note,noteTone = colors.amber,focus,accent,scale = 1}) {
    const C = VizThemes.colors;
    const active = focus || accent;
    const outline = active ? pigment(stroke) : tone(C.muted,C.ink,VizThemes.dark ? .65 : .35);
    r *= Math.max(.15,scale);
    ctx.beginPath(); ctx.arc(x,y,r,0,arc);
    ctx.fillStyle = active ? tone(C.base,outline,.12) : C.base;
    ctx.fill();
    ring(ctx,x,y,r,outline,active ? 2.1 : 1.9);
    if (focus) ring(ctx,x,y,r+3.5,outline,1.2);
    glyph(ctx,x,y,short(value),Math.max(5,Math.min(17,r*.86)),C.ink,'center',Math.max(3,r*1.7),600);
    if (label && scale > .55) glyph(ctx,x,y-r-7,label,Math.max(6,Math.min(11,r*.69)),colors.muted);
    if (note && scale > .65) glyph(ctx,x+r+2,y+r*.75,note,Math.max(6,Math.min(10,r*.65)),noteTone,'left');
  }
  function sphere(ctx,node) {
    // Projected persistent-tree nodes keep their world coordinates.
    if (node.at) shadedSphere(ctx,node);
    else flatNode(ctx,node);
  }
  function shadedSphere(ctx,{x,y,r,stroke,value,label,note,noteTone = colors.amber,focus,accent,scale = 1,energy = 0}) {
    const C = VizThemes.colors, dark = VizThemes.dark, tint = pigment(stroke);
    r *= Math.max(.15,scale);
    const shadow = ctx.createRadialGradient(x,y+r*.83,0,x,y+r*.83,r*1.35);
    const shadowColor = dark ? C.crust : tone(C.quiet,C.ink,.22);
    shadow.addColorStop(0,shadowColor+(dark ? 'ae' : '35'));
    shadow.addColorStop(1,shadowColor+'00');
    ctx.save();
    ctx.translate(x,y+r*.83); ctx.scale(1,.34); ctx.translate(-x,-y-r*.83);
    ctx.fillStyle = shadow; ctx.fillRect(x-r*1.4,y-r*.6,r*2.8,r*2.8);
    ctx.restore();
    const gradient = ctx.createRadialGradient(x-r*.34,y-r*.43,r*.02,x,y,r);
    if (dark) {
      gradient.addColorStop(0,tone(C.ink,tint,.4));
      gradient.addColorStop(.29,tone(C.surface,tint,.61));
      gradient.addColorStop(.71,tone(C.mantle,tint,.24));
      gradient.addColorStop(1,C.crust);
    } else {
      const lit = focus || accent;
      gradient.addColorStop(0,'#ffffff');
      gradient.addColorStop(.27,tone('#ffffff',tint,lit ? .14 : .025));
      gradient.addColorStop(.68,tone(C.ceramic,tint,lit ? .33 : .055));
      gradient.addColorStop(1,tone(C.ceramic,tint,lit ? .47 : .16));
    }
    ctx.beginPath(); ctx.arc(x,y,r,0,arc);
    ctx.fillStyle = gradient; ctx.fill();
    ring(ctx,x,y,r,tone(C.edge,tint,focus ? .98 : dark || accent ? .75 : .54),focus ? 1.35 : .9);
    if (focus || energy > 0) {
      const strength = Math.round(clamp((focus ? .36 : 0)+energy*.44,0,1)*255).toString(16).padStart(2,'0');
      ring(ctx,x,y,r+2.8+energy*5,tint+strength,1);
      if (energy > 0) ring(ctx,x,y,r+5+energy*8,tint+'29',1.1);
    }
    glyph(ctx,x,y+.5,short(value),Math.max(5,Math.min(17,r*.88)),dark ? C.ink : tone(C.ink,'#111827',.32),'center',Math.max(3,r*1.67));
    if (label && scale > .55) glyph(ctx,x,y-r-7,label,Math.max(6,Math.min(11,r*.69)),colors.muted);
    if (note && scale > .65) glyph(ctx,x+r+2,y+r*.75,note,Math.max(6,Math.min(10,r*.65)),noteTone,'left');
  }

  const bounds = ['x','y','r','x1','y1','x2','y2','w','h','size','width','energy'];
  function track(before,after) {
    const previous = before?.byId;
    const next = after.byId;
    const removed = before?.marks.filter(mark => !next.has(mark.id)).map(mark => [mark,null]) ?? [];
    return [
      ...removed.filter(([mark]) => mark.underNodes),
      ...after.marks.map(mark => [previous?.get(mark.id),mark]),
      ...removed.filter(([mark]) => !mark.underNodes),
    ];
  }
  function frame(marks,meta = {}) {
    const byId = new Map(marks.map(mark => [mark.id,mark]));
    const geometry = marks.map(mark => {
      const edge = mark.type === 'line' && mark.create && /^(.*)\/e(\d+)$/.exec(mark.id);
      if (!edge) return mark;
      const [,tree,heap] = edge;
      const child = byId.get(`${tree}/n${heap}`);
      const parent = byId.get(`${tree}/n${Math.floor(Number(heap)/2)}`);
      if (!child || !parent) return mark;
      // Solid circles mask center-to-center links even while node radii animate.
      const link = {...mark,x1:parent.x,y1:parent.y,x2:child.x,y2:child.y,underNodes:true,
        width:Math.max(mark.width ?? 1,1.5),
        stroke:mark.stroke === colors.edge ? blend(colors.edge,colors.muted,.78) : mark.stroke};
      byId.set(link.id,link);
      return link;
    });
    return {marks:geometry,byId,...meta};
  }
  function sample(tracks,t) {
    return tracks.map(([a,b]) => {
      const pulse = Math.sin(Math.PI*t);
      if (!a) return {...b,alpha:b.type === 'text' ? t : 1,progress:t,
        scale:b.type === 'sphere' ? .15+.85*t+.16*pulse*t : 1,energy:b.type === 'sphere' ? pulse : 0};
      if (!b) return a.type === 'sphere' && !a.at
        ? {...a,scale:(a.scale ?? 1)*(1-t)}
        : {...a,alpha:(a.alpha ?? 1)*(1-t)};
      if (a === b && !b.pulse) return b;
      const result = {...(t < .5 ? a : b),alpha:mix(a.alpha ?? 1,b.alpha ?? 1,t)};
      for (const key of bounds) if (typeof a[key] === 'number' && typeof b[key] === 'number') result[key] = mix(a[key],b[key],t);
      result.stroke = blend(a.stroke,b.stroke,t);
      result.fill = blend(a.fill,b.fill,t);
      result.progress = mix(a.progress ?? 1,1,t);
      result.scale = mix(a.scale ?? 1,1,t)+(b.pulse && b.type === 'sphere' ? pulse*.13 : 0);
      result.energy = b.pulse ? pulse : (b.focus && !a.focus ? pulse*.7 : 0);
      if (b.flow) result.flow = b.flow*t;
      return result;
    });
  }

  function attach(canvas,renderer) {
    const visible = canvas.getContext('2d',{alpha:false});
    const makeBuffer = () => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
    const buffer = makeBuffer(), background = makeBuffer();
    const ctx = buffer.getContext('2d',{alpha:false});
    const bg = background.getContext('2d',{alpha:false});
    let width = 0,height = 0,dpr = 0,raf = 0,index = 0,frames = [],forward = [],backward = [],animation,painted;
    const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight, ratio = devicePixelRatio || 1;
      if (!w || !h || (w === width && h === height && ratio === dpr)) return false;
      width = w; height = h; dpr = ratio;
      canvas.width = buffer.width = background.width = Math.round(width*dpr);
      canvas.height = buffer.height = background.height = Math.round(height*dpr);
      return true;
    }
    function backdrop() {
      bg.setTransform(dpr,0,0,dpr,0,0);
      bg.fillStyle = VizThemes.colors.base; bg.fillRect(0,0,width,height);
    }
    function draw(now) {
      raf = 0;
      if (!frames.length) return;
      if (resize()) backdrop();
      if (!width) return;
      const moving = renderer.tick?.(now);
      let marks = frames[index].marks;
      if (animation) {
        const raw = clamp((now-animation.start)/animation.duration,0,1);
        const t = raw*raw*(3-2*raw);
        if (raw < 1) marks = sample(animation.tracks,t);
        else animation = null;
      }
      painted = marks;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(background,0,0);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      renderer.paint(ctx,marks,frames[index],width,height);
      visible.drawImage(buffer,0,0);
      if (animation || moving) schedule();
    }
    new ResizeObserver(schedule).observe(canvas);
    window.addEventListener('resize',schedule);
    window.addEventListener('segtree-theme',() => {
      if (!frames.length) return;
      if (raf) cancelAnimationFrame(raf);
      backdrop();
      draw(performance.now());
    });
    function load(next,at,animate = false) {
      const before = animate && painted ? frame(painted) : null;
      const start = performance.now();
      frames = next;
      forward = frames.map((target,i) => track(frames[i-1],target));
      backward = frames.map((target,i) => track(frames[i+1],target));
      canvas.dataset.keyframesMs = (performance.now()-start).toFixed(2);
      index = at;
      animation = before && !reduce.matches ? {tracks:track(before,frames[index]),start:performance.now(),duration} : null;
      if (raf) cancelAnimationFrame(raf);
      draw(performance.now());
    }
    return {
      load, schedule,
      show(next,speed) {
        if (next !== index && !reduce.matches) {
          const tracks = animation && painted ? track(frame(painted),frames[next])
            : next === index+1 ? forward[next] : next === index-1 ? backward[next] : track(frames[index],frames[next]);
          animation = {tracks,start:performance.now(),duration:duration/speed};
        } else if (next !== index) animation = null;
        index = next; schedule();
      },
      point(event) {
        const box = canvas.getBoundingClientRect();
        return renderer.hit?.(event.clientX-box.left,event.clientY-box.top);
      },
    };
  }
  globalThis.VizCanvas = {colors,mix,clamp,arc,tone,pigment,short,glyph,sphere,frame,attach};
})();
