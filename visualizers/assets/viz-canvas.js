/* Catppuccin Mocha and the shared HiDPI frame compositor. */
(() => {
  'use strict';
  const colors = {
    base:'#1e1e2e', crust:'#11111b', mantle:'#181825', surface:'#313244', edge:'#45475a',
    ink:'#cdd6f4', muted:'#a6adc8', quiet:'#6c7086', blue:'#89b4fa', sapphire:'#74c7ec',
    green:'#a6e3a1', amber:'#f9e2af', peach:'#fab387', red:'#f38ba8', teal:'#94e2d5', mauve:'#cba6f7',
  };
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (value,low,high) => Math.max(low,Math.min(high,value));
  const arc = Math.PI*2;
  const mono = 'Consolas, "Microsoft YaHei", monospace';
  const tone = (a,b,t) => {
    if (a === b || !a || !b) return b ?? a;
    const av = parseInt(a.slice(1),16), bv = parseInt(b.slice(1),16);
    return '#' + [16,8,0].map(shift => Math.round(mix(av >> shift & 255,bv >> shift & 255,t)).toString(16).padStart(2,'0')).join('');
  };
  const short = value => Number.isFinite(value) && Math.abs(value) >= 100000 ? Number(value.toPrecision(4)).toExponential() : String(value ?? '·');
  function glyph(ctx,x,y,value,size,fill = colors.ink,align = 'center',max) {
    ctx.fillStyle = fill;
    ctx.font = `500 ${size}px ${mono}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (max) ctx.fillText(value,x,y,max);
    else ctx.fillText(value,x,y);
  }
  function ring(ctx,x,y,r,tint,width = 1) {
    ctx.beginPath(); ctx.arc(x,y,r,0,arc);
    ctx.strokeStyle = tint; ctx.lineWidth = width; ctx.stroke();
  }
  function sphere(ctx,{x,y,r,stroke,value,label,note,noteTone = colors.amber,focus,scale = 1,energy = 0},motion) {
    r *= Math.max(.15,scale);
    const shadow = ctx.createRadialGradient(x,y+r*.83,0,x,y+r*.83,r*1.35);
    shadow.addColorStop(0,colors.crust+'bd');
    shadow.addColorStop(1,colors.crust+'00');
    ctx.save();
    ctx.translate(x,y+r*.83); ctx.scale(1,.34); ctx.translate(-x,-y-r*.83);
    ctx.fillStyle = shadow; ctx.fillRect(x-r*1.4,y-r*.6,r*2.8,r*2.8);
    ctx.restore();
    const gradient = ctx.createRadialGradient(x-r*.37,y-r*.44,r*.03,x,y,r);
    gradient.addColorStop(0,tone(colors.ink,stroke,motion ? .36 : .55));
    gradient.addColorStop(.28,tone(colors.surface,stroke,.66));
    gradient.addColorStop(.69,tone(colors.mantle,stroke,.25));
    gradient.addColorStop(1,colors.crust);
    ctx.beginPath(); ctx.arc(x,y,r,0,arc);
    ctx.fillStyle = gradient; ctx.fill();
    ring(ctx,x,y,r,tone(colors.edge,stroke,focus ? .95 : .72),focus ? 1.3 : .8);
    if (focus || energy > 0) {
      const strength = Math.round(clamp((focus ? .36 : 0)+energy*.44,0,1)*255).toString(16).padStart(2,'0');
      ring(ctx,x,y,r+2.8+energy*5,stroke+strength,1);
      if (motion) ring(ctx,x,y,r+5+energy*8,stroke+'29',1.1);
    }
    glyph(ctx,x,y+.5,short(value),Math.max(5,Math.min(17,r*.88)),colors.ink,'center',Math.max(3,r*1.67));
    if (label && scale > .55) glyph(ctx,x,y-r-7,label,Math.max(6,Math.min(11,r*.69)),colors.muted);
    if (note && scale > .65) glyph(ctx,x+r+2,y+r*.75,note,Math.max(6,Math.min(10,r*.65)),noteTone,'left');
  }

  const bounds = ['x','y','r','x1','y1','x2','y2','w','h','size','width','energy'];
  function track(before,after) {
    const previous = before?.byId;
    const next = after.byId;
    return [
      ...after.marks.map(mark => [previous?.get(mark.id),mark]),
      ...(before?.marks.filter(mark => !next.has(mark.id)).map(mark => [mark,null]) ?? []),
    ];
  }
  function frame(marks,meta = {}) {
    return {marks,byId:new Map(marks.map(mark => [mark.id,mark])),...meta};
  }
  function sample(tracks,t,motion) {
    return tracks.map(([a,b]) => {
      const pulse = Math.sin(Math.PI*t);
      if (!a) return {...b,alpha:b.type === 'text' ? t : 1,progress:t,
        scale:b.type === 'sphere' ? .15+.85*t+.16*pulse*t : 1,energy:b.type === 'sphere' ? pulse : 0};
      if (!b) return {...a,alpha:(a.alpha ?? 1)*(1-t)};
      if (a === b && !b.pulse) return b;
      const result = {...(t < .5 ? a : b),alpha:mix(a.alpha ?? 1,b.alpha ?? 1,t)};
      for (const key of bounds) if (typeof a[key] === 'number' && typeof b[key] === 'number') result[key] = mix(a[key],b[key],t);
      result.stroke = tone(a.stroke,b.stroke,t);
      result.fill = tone(a.fill,b.fill,t);
      result.progress = mix(a.progress ?? 1,1,t);
      result.scale = mix(a.scale ?? 1,1,t)+(b.pulse && b.type === 'sphere' ? pulse*.13 : 0);
      result.energy = b.pulse ? pulse : (motion && b.focus && !a.focus ? pulse*.7 : 0);
      if (b.flow) result.flow = b.flow*t;
      return result;
    });
  }

  function attach(canvas,motion,renderer) {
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
      if (!w || !h || (w === width && h === height && ratio === dpr)) return;
      width = w; height = h; dpr = ratio;
      canvas.width = buffer.width = background.width = Math.round(width*dpr);
      canvas.height = buffer.height = background.height = Math.round(height*dpr);
      bg.setTransform(dpr,0,0,dpr,0,0);
      bg.fillStyle = motion ? colors.crust : colors.base; bg.fillRect(0,0,width,height);
      if (motion) {
        bg.beginPath();
        for (let x = (width/2)%28; x < width; x += 28) { bg.moveTo(x,0); bg.lineTo(x,height); }
        for (let y = (height/2)%28; y < height; y += 28) { bg.moveTo(0,y); bg.lineTo(width,y); }
        bg.strokeStyle = colors.surface+'58'; bg.lineWidth = .6; bg.stroke();
      }
    }
    function draw(now) {
      raf = 0;
      if (!frames.length) return;
      resize();
      if (!width) return;
      const moving = renderer.tick?.(now);
      let marks = frames[index].marks;
      if (animation) {
        const raw = clamp((now-animation.start)/animation.duration,0,1);
        const t = motion ? raw*raw*(3-2*raw) : 1-(1-raw)**3;
        if (raw < 1) marks = sample(animation.tracks,t,motion);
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
    function load(next,at,animate = false) {
      const before = animate && painted ? frame(painted) : null;
      const start = performance.now();
      frames = next;
      forward = frames.map((target,i) => track(frames[i-1],target));
      backward = frames.map((target,i) => track(frames[i+1],target));
      canvas.dataset.keyframesMs = (performance.now()-start).toFixed(2);
      index = at;
      animation = before && !reduce.matches ? {tracks:track(before,frames[index]),start:performance.now(),duration:motion ? 480 : 220} : null;
      if (raf) cancelAnimationFrame(raf);
      draw(performance.now());
    }
    return {
      load, schedule,
      show(next,speed) {
        if (next !== index && !reduce.matches) {
          const tracks = animation && painted ? track(frame(painted),frames[next])
            : next === index+1 ? forward[next] : next === index-1 ? backward[next] : track(frames[index],frames[next]);
          animation = {tracks,start:performance.now(),duration:(motion ? 480 : 220)/speed};
        } else if (next !== index) animation = null;
        index = next; schedule();
      },
      point(event) {
        const box = canvas.getBoundingClientRect();
        return renderer.hit?.(event.clientX-box.left,event.clientY-box.top);
      },
    };
  }
  globalThis.VizCanvas = {colors,mix,clamp,arc,tone,short,glyph,ring,sphere,frame,attach};
})();
