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
  function flatNode(ctx,{x,y,r,stroke,value,label,labelGap = 7,note,noteWidth,noteTone = colors.amber,focus,accent,scale = 1}) {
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
    if (label && scale > .55) glyph(ctx,x,y-r-labelGap,label,Math.max(6,Math.min(11,r*.69)),colors.muted);
    if (note && scale > .65) {
      const size = clamp(r*.65,6,10);
      if (noteWidth) glyph(ctx,x,y+r+(focus ? 9 : 6.5),note,size,noteTone,'center',noteWidth);
      else glyph(ctx,x+r+2,y+r*.75,note,size,noteTone,'left');
    }
  }
  const barHeight = mark => mark.h*Math.max(.15,mark.scale ?? 1);
  function intervalBar(ctx,mark) {
    const {x,y,w,stroke,value,label,labelWidth,dividers,heap,tag,focus,emphasis,tint,slice,scale = 1,energy = 0} = mark;
    const C = VizThemes.colors, dark = VizThemes.dark;
    const h = barHeight(mark), left = x-w/2, top = y-h/2, bottom = y+h/2;
    const outline = tone(tone(C.muted,C.ink,dark ? .65 : .35),pigment(stroke),emphasis);
    const size = clamp(Math.min(mark.h*.44,w*.38),10,16);
    const numeral = short(value);
    const showText = scale >= .55;
    ctx.font = `600 ${size}px ${mono}`;
    const valueWidth = Math.min(w-8,ctx.measureText(numeral).width);
    const box = new Path2D();
    box.roundRect(left,top,w,h,4);
    ctx.fillStyle = tone(C.base,outline,tint);
    ctx.fill(box);
    ctx.save();
    ctx.clip(box);
    if (slice?.alpha > 0) {
      const {x1,x2,fill,alpha,partial,cutLeft,cutRight} = slice;
      const accent = pigment(fill);
      ctx.fillStyle = tone(C.base,accent,mix(.11,dark ? .18 : .22,partial)*alpha);
      ctx.fillRect(x1,top,x2-x1,h);
      if (partial) {
        ctx.save();
        const opacity = ctx.globalAlpha*alpha;
        ctx.fillStyle = accent;
        ctx.globalAlpha = opacity*partial;
        ctx.fillRect(x1,bottom-2.5,x2-x1,2.5);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        for (const [boundary,strength] of [[x1,cutLeft],[x2,cutRight]]) {
          if (!strength) continue;
          ctx.globalAlpha = opacity*strength*.75;
          ctx.beginPath(); ctx.moveTo(boundary,top);
          // Keep the cut visible above and below any numeral that crosses it.
          if (showText && Math.abs(boundary-x) < valueWidth/2+2) {
            const clearance = Math.min(h/2,size*.6);
            ctx.lineTo(boundary,y-clearance); ctx.moveTo(boundary,y+clearance);
          }
          ctx.lineTo(boundary,bottom); ctx.stroke();
        }
        ctx.restore();
      }
    }
    if (dividers.length) {
      ctx.save();
      ctx.globalAlpha *= .28;
      ctx.strokeStyle = C.edge; ctx.lineWidth = .8;
      ctx.beginPath();
      for (const boundary of dividers) {
        ctx.moveTo(boundary,top+2); ctx.lineTo(boundary,bottom-2);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    ctx.strokeStyle = outline; ctx.lineWidth = 1.9+.2*emphasis; ctx.stroke(box);
    if (focus) {
      ctx.save();
      ctx.globalAlpha *= 1-.30*energy;
      ctx.beginPath(); ctx.roundRect(left-3.5,top-3.5,w+7,h+7,6.5);
      ctx.lineWidth = 1.25; ctx.stroke();
      ctx.restore();
    }
    if (!showText) return;
    glyph(ctx,x,y,numeral,size,C.ink,'center',w-8,600);
    ctx.font = `500 10.5px ${mono}`;
    const captionW = Math.min(labelWidth,ctx.measureText(label).width);
    ctx.fillStyle = C.base;
    ctx.fillRect(x-captionW/2-2,top-15,captionW+4,12);
    glyph(ctx,x,top-9,label,10.5,colors.muted,'center',labelWidth);
    if (heap) {
      const leaf = !dividers.length;
      glyph(ctx,leaf ? x : left+w-7,leaf ? bottom+10 : top+8,`id=${heap}`,9.5,colors.muted,leaf ? 'center' : 'right',w-10);
    }
    if (tag) {
      const note = `lazy=${short(tag)}`;
      ctx.font = `600 10px ${mono}`;
      const badgeW = Math.min(w-8,ctx.measureText(note).width+12);
      const right = left+w-6, inside = right-badgeW >= x+valueWidth/2+5;
      const badgeX = inside ? right-badgeW : x-badgeW/2;
      const badgeY = inside ? y-8 : bottom+6;
      ctx.beginPath(); ctx.roundRect(badgeX,badgeY,badgeW,16,4);
      ctx.fillStyle = tone(C.base,C.amber,.11); ctx.fill();
      ctx.strokeStyle = tone(C.base,C.amber,.68); ctx.lineWidth = .85; ctx.stroke();
      glyph(ctx,badgeX+badgeW/2,badgeY+8,note,10,colors.amber,'center',badgeW-8,600);
    }
  }
  const bounds = ['x','y','z','r','x1','y1','x2','y2','w','h','size','width','energy'];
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
      const edge = mark.type === 'line' && mark.create && !mark.barLink && /^(.*)\/e(\d+)$/.exec(mark.id);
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
  function sampleSlice(a,b,t) {
    if (!a || !b) {
      const slice = b ?? a;
      return slice && {...slice,alpha:slice.alpha*(b ? t : 1-t)};
    }
    const result = {fill:blend(a.fill,b.fill,t)};
    for (const key of ['alpha','x1','x2','partial','cutLeft','cutRight']) result[key] = mix(a[key],b[key],t);
    return result;
  }
  function sample(tracks,t) {
    return tracks.map(([a,b]) => {
      const pulse = Math.sin(Math.PI*t);
      if (!a) {
        const fade = b.fade || ['text','rect','dot','pointer'].includes(b.type) || (b.type === 'line' && !b.create);
        return {...b,alpha:(b.alpha ?? 1)*(fade ? t : 1),progress:t,
          flow:(b.flow ?? 0)*t,flowStroke:b.stroke,
          scale:b.type === 'bar' ? .15+.85*t : b.type === 'sphere' ? .15+.85*t+.16*pulse*t : 1,energy:b.type === 'sphere' ? pulse : 0};
      }
      if (!b) return a.type === 'sphere' && !a.at
        ? {...a,scale:(a.scale ?? 1)*(1-t)}
        : {...a,alpha:(a.alpha ?? 1)*(1-t),flow:0};
      if (a === b && !b.pulse) return b;
      const result = {...(t < .5 ? a : b),alpha:mix(a.alpha ?? 1,b.alpha ?? 1,t)};
      for (const key of bounds) if (typeof a[key] === 'number' && typeof b[key] === 'number') result[key] = mix(a[key],b[key],t);
      result.stroke = blend(a.stroke,b.stroke,t);
      result.fill = blend(a.fill,b.fill,t);
      result.progress = mix(a.progress ?? 1,1,t);
      result.scale = mix(a.scale ?? 1,1,t)+(b.pulse && b.type === 'sphere' ? pulse*.13 : 0);
      result.energy = b.pulse ? pulse : (b.focus && !a.focus ? pulse*.7 : 0);
      if (typeof b.dash === 'boolean') result.dashGap = mix(a.dashGap ?? (a.dash ? 5 : 0),b.dash ? 5 : 0,t);
      if (b.type === 'bar') {
        result.emphasis = mix(a.emphasis,b.emphasis,t);
        result.tint = mix(a.tint,b.tint,t);
        result.slice = sampleSlice(a.slice,b.slice,t);
      }
      if (b.flow) {
        result.flow = b.flow*t;
        result.reverse = Boolean(b.reverse);
        result.flowStroke = b.stroke;
      } else result.flow = 0;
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
  globalThis.VizCanvas = {colors,mix,clamp,arc,tone,pigment,short,glyph,sphere:flatNode,barHeight,intervalBar,frame,attach};
})();
