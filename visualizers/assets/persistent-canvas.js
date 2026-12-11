/* Slidev perspective geometry with atomic copy-on-write animation. */
(() => {
  'use strict';
  const {mix,tone,clamp,arc,glyph,short,frame} = VizCanvas;
  const gap = .96;
  const views = {'3d':{yaw:-.45,pitch:.39,zoom:1},front:{yaw:0,pitch:.55,zoom:1},top:{yaw:.08,pitch:1.44,zoom:1}};
  const colorIndex = version => version === 0 ? 0 : 1+(version-1)%4;
  const slidevLine = ['#64748B','#1D4ED8','#047857','#BE123C','#B45309','#6D28D9'];
  const slidevFill = ['#F1F5F9','#EFF6FF','#ECFDF5','#FFF1F2','#FFFBEB','#F5F3FF'];
  const palettes = new Map();

  function luminance(hex) {
    const channel = offset => {
      const value = parseInt(hex.slice(offset,offset+2),16)/255;
      return value <= .04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
    };
    return .2126*channel(1)+.7152*channel(3)+.0722*channel(5);
  }
  function palette() {
    const name = VizThemes.name;
    if (palettes.has(name)) return palettes.get(name);
    const dark = VizThemes.dark, C = VizThemes.colors;
    const line = dark ? [C.muted,C.blue,C.green,C.red,C.amber,C.mauve] : slidevLine;
    const fill = dark ? line.map(color => tone(C.base,color,.16)) : slidevFill;
    const number = line.map((color,i) => {
      // Keep the layer hue and adjust only numerals that miss 4.5:1.
      const paper = luminance(fill[i])+.05;
      const endpoint = dark ? '#ffffff' : '#000000';
      const target = dark ? paper*4.5 : paper/4.5;
      for (let amount=0;amount<=100;amount++) {
        const ink = tone(color,endpoint,amount/100);
        const level = luminance(ink)+.05;
        if (dark ? level >= target : level <= target) return ink;
      }
      return endpoint;
    });
    const scheme = {
      dark,line,fill,number,shared:dark ? C.teal : '#0F766E',
      contrast:dark ? C.crust : '#FFFFFF',
      labelBg:dark ? 'rgba(41, 44, 60, 0.90)' : 'rgba(250, 249, 246, 0.88)',
    };
    palettes.set(name,scheme);
    return scheme;
  }

  const key = ({v,h}) => `${v}:${h}`;
  const ref = node => ({v:node.version,h:node.h});
  const edgeKey = (from,to) => `e/${key(from)}>${key(to)}`;
  const point = (x,y,z) => ({x,y,z});
  function plan(v) {
    const y = v*gap, width = 2.65, front = -1.52, back = 1.55;
    return {
      id:`p/${v}`,type:'plane',v,y,
      corners:[point(-width,y,front),point(width,y,front),point(width,y,back),point(-width,y,back)],
      grid:[
        ...[-2,-1,0,1,2].map(x => [point(x,y,front),point(x,y,back)]),
        ...[-1,0,1].map(z => [point(-width,y,z),point(width,y,z)]),
      ],
    };
  }

  function bake(steps) {
    const {domain} = steps[0];
    const levels = steps.at(-1).roots.length-1;
    const plans = Array.from({length:levels+1},(_,v) => plan(v));
    const coordinates = new Map();
    const pointAt = node => {
      const id = key(ref(node));
      if (!coordinates.has(id)) coordinates.set(id,point(
        4.56*((node.l+node.r-1)/(2*domain)-.5),
        node.version*gap,
        domain === 1 ? 0 : -1.16+2.30*node.depth/Math.log2(domain),
      ));
      return coordinates.get(id);
    };
    return steps.map(step => {
      const latestVersion = step.roots.length-1;
      const marks = plans.slice(0,latestVersion+1);
      const hits = new Set((step.hits ?? []).map(key));
      const children = new Set((step.pushup ?? []).map(key));
      const parent = step.pulseNode && key(step.pulseNode);
      const newNode = step.newNode && key(step.newNode);
      const edge = step.newEdge && edgeKey(step.newEdge.from,step.newEdge.to);
      const seen = new Set();
      function collect(node) {
        const handle = ref(node), id = key(handle);
        if (seen.has(id)) return;
        seen.add(id);
        const at = pointAt(node);
        for (const child of [node.left,node.right]) {
          if (!child) continue;
          const dest = ref(child), link = edgeKey(handle,dest);
          const flow = id === parent && children.has(key(dest));
          marks.push({
            id:link,type:'edge',v:handle.v,a:at,b:pointAt(child),shared:handle.v !== dest.v,
            flow:flow ? 1 : 0,focus:flow || link === edge,
          });
          collect(child);
        }
        const focus = id === parent || id === newNode || hits.has(id) || children.has(id);
        marks.push({id,type:'sphere',at,v:handle.v,h:handle.h,value:node.sum,focus,pulse:id === parent});
      }
      step.roots.forEach(collect);
      return frame(marks,{levels,latestVersion,domain,pair:step.pair});
    });
  }

  function attach(canvas,onView) {
    const camera = {...views['3d']}, target = {...camera};
    let drag, lastTick = 0, pair;
    const player = VizCanvas.attach(canvas,{
      tick(now) {
        const fraction = 1-Math.exp(-clamp(now-lastTick,8,40)/67);
        lastTick = now;
        let moving = false;
        for (const key of ['yaw','pitch','zoom']) {
          const delta = target[key]-camera[key];
          camera[key] = Math.abs(delta) < .001 ? target[key] : camera[key]+delta*fraction;
          moving ||= camera[key] !== target[key];
        }
        return moving;
      },
      paint(ctx,marks,step,w,h) {
        const {dark,line,fill,number,shared,contrast,labelBg} = palette();
        const {yaw,pitch,zoom} = camera;
        const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
        const labelWidth = 46, rail = labelWidth+14;
        const unitsHigh = Math.max(5.25,2.35+step.levels*.975);
        const unit = Math.min((w-rail)/8.7,h/unitsHigh)*zoom;
        const focal = Math.max(10,step.levels*.9+5);
        function project({x,y,z}) {
          y -= step.levels*gap/2;
          const xr = x*cy-z*sy,zr = z*cy+x*sy,yr = y*cp-zr*sp;
          const depth = y*sp+zr*cp, perspective = focal/(focal-depth);
          return {x:(w-rail)*.50+xr*perspective*unit,y:h*.51-yr*perspective*unit,perspective,depth};
        }
        function stroke(a,b,tint,weight,dashed = false,progress = 1) {
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(mix(a.x,b.x,progress),mix(a.y,b.y,progress));
          ctx.strokeStyle = tint; ctx.lineWidth = weight;
          ctx.setLineDash(dashed ? [4,4] : []); ctx.stroke(); ctx.setLineDash([]);
        }
        const selected = pair ?? step.pair;
        const active = v => selected.includes(v);
        const latest = v => v === step.latestVersion && v > 0;
        const planes = marks.filter(m => m.type === 'plane')
          .map(plane => ({...plane,corners:plane.corners.map(project),center:project(point(0,plane.y,0))}))
          .sort((a,b) => pitch < 0 ? b.v-a.v : a.v-b.v);
        const rightmost = Math.max(...planes.flatMap(plane => plane.corners.map(p => p.x)));
        const labelLeft = Math.min(w-labelWidth-8,rightmost+10);

        ctx.save();
        ctx.beginPath(); ctx.rect(0,0,labelLeft-4,h); ctx.clip();
        for (const {v,corners,grid,progress=1,alpha=1} of planes) {
          const tint = line[colorIndex(v)];
          ctx.globalAlpha = alpha*progress;
          ctx.beginPath();
          corners.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
          ctx.closePath();
          ctx.fillStyle = tint+(active(v) ? (dark ? '22' : '13') : (dark ? '0d' : '08'));
          ctx.fill();
          ctx.strokeStyle = tint+(active(v) ? (dark ? '99' : '88') : (dark ? '46' : '35'));
          ctx.lineWidth = active(v) ? 1.3 : .8;
          ctx.stroke();
          for (const [a,b] of grid) stroke(project(a),project(b),tint+(dark ? '28' : '23'),.7);
        }

        const edges = marks.filter(mark => mark.type === 'edge')
          .map(edge => ({...edge,a:project(edge.a),b:project(edge.b)})).sort((a,b) => a.a.depth-b.a.depth);
        for (const {v,a,b,shared:reused,focus,alpha=1,progress=1,flow=0} of edges) {
          const tint = reused ? shared : line[colorIndex(v)];
          const opacity = reused ? (latest(v) || focus ? 'B8' : '72') : latest(v) ? 'FF' : '74';
          const weight = reused ? (focus ? 1.65 : 1.35) : latest(v) ? 2.6 : 1.35;
          ctx.globalAlpha = alpha;
          stroke(a,b,tint+opacity,weight,reused,progress);
          if (flow > 0 && flow < 1) {
            ctx.beginPath(); ctx.arc(mix(b.x,a.x,flow),mix(b.y,a.y,flow),2.5,0,arc);
            ctx.fillStyle = tint; ctx.fill();
          }
        }

        const radiusScale = Math.min(clamp(unit/54,.78,1.50),(4.56/Math.max(1,step.domain))*unit*.42/11);
        const nodes = marks.filter(mark => mark.type === 'sphere')
          .map(node => ({...node,...project(node.at)})).sort((a,b) => a.depth-b.depth);
        for (const {v,h:heap,x,y,perspective,value,focus,alpha=1,scale=1} of nodes) {
          const index = colorIndex(v), tint = line[index], solid = latest(v);
          const r = (solid ? 11 : 8.5)*perspective*radiusScale*Math.max(.15,scale);
          ctx.globalAlpha = alpha;
          ctx.beginPath(); ctx.arc(x,y,r,0,arc);
          ctx.fillStyle = solid ? tint : fill[index]; ctx.fill();
          ctx.strokeStyle = tint; ctx.lineWidth = active(v) && heap === 1 ? 2 : 1.1; ctx.stroke();
          if (focus) {
            ctx.beginPath(); ctx.arc(x,y,r+3.4,0,arc);
            ctx.strokeStyle = tint+'90'; ctx.lineWidth = 1.35; ctx.stroke();
          }
          glyph(ctx,x,y+.5,short(value),clamp(r*.86,6.5,solid ? 14.5 : 12),
            solid ? contrast : number[index],'center',r*1.7,650);
        }
        ctx.restore();

        const labels = planes.map(plane => ({v:plane.v,y:plane.center.y,alpha:(plane.alpha ?? 1)*(plane.progress ?? 1)}))
          .sort((a,b) => a.y-b.y || b.v-a.v);
        const spacing = Math.min(17,(h-24)/Math.max(1,labels.length-1));
        const labelHeight = Math.min(15,spacing-1);
        const font = Math.min(11,labelHeight-3);
        let bound = 12;
        for (const label of labels) { label.y = Math.max(label.y,bound); bound = label.y+spacing; }
        bound = h-12;
        for (let i=labels.length-1;i>=0;i--) { labels[i].y = Math.min(labels[i].y,bound); bound = labels[i].y-spacing; }
        for (const {v,y,alpha} of labels) {
          const tint = line[colorIndex(v)];
          ctx.globalAlpha = alpha;
          ctx.beginPath(); ctx.roundRect(labelLeft,y-labelHeight/2,labelWidth,labelHeight,3);
          ctx.fillStyle = labelBg; ctx.fill();
          ctx.strokeStyle = tint+(active(v) ? '88' : '38'); ctx.lineWidth = .75; ctx.stroke();
          glyph(ctx,labelLeft+6,y+.5,`rt[${v}]`,font,tint,'left',labelWidth-10,650);
        }
        ctx.globalAlpha = 1;
        canvas.dataset.labels = JSON.stringify(labels.map(({y,v}) => ({x:labelLeft,y:y-labelHeight/2,w:labelWidth,h:labelHeight,v})));
        canvas.dataset.yaw = String(yaw);
        canvas.dataset.zoom = String(zoom);
      },
    });
    function choose(view) {
      Object.assign(target,views[view]);
      onView(view);
      player.schedule();
    }
    function zoom(ratio) {
      target.zoom = clamp(target.zoom*ratio,.7,1.58);
      player.schedule();
    }
    canvas.addEventListener('pointerdown',event => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    canvas.addEventListener('pointermove',event => {
      if (drag?.id !== event.pointerId) return;
      target.yaw += (event.clientX-drag.x)*.009;
      target.pitch = clamp(target.pitch-(event.clientY-drag.y)*.009,-.8,1.54);
      drag.x = event.clientX;
      drag.y = event.clientY;
      onView('3d');
      player.schedule();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,() => { drag = null; });
    canvas.addEventListener('wheel',event => { event.preventDefault(); zoom(event.deltaY<0 ? 1.1 : 1/1.1); },{passive:false});
    return {...player,bake,choose,zoom,compare(selection) { pair = selection; player.schedule(); }};
  }
  globalThis.PersistentCanvas = {attach,bake};
})();
