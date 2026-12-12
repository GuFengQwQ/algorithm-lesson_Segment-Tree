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
      pointer:dark ? {rt1:C.sapphire,rt2:C.mauve} : {rt1:'#0E7490',rt2:'#7C3AED'},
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
        const solid = handle.v > 0 && handle.v === latestVersion;
        marks.push({id,type:'sphere',at,v:handle.v,h:handle.h,r:solid ? 11 : 8.5,size:solid ? 14.5 : 12,
          value:node.sum,focus,hit:hits.has(id),pulse:id === parent});
      }
      step.roots.forEach(collect);
      for (const role of ['rt1','rt2']) {
        if (!step[role]) continue;
        const nodeId = key(step[role]), version = step[role].v;
        const r = version > 0 && version === latestVersion ? 11 : 8.5;
        marks.push({id:`ptr/${role}`,type:'pointer',role,nodeId,r,...coordinates.get(nodeId)});
      }
      return frame(marks,{levels,latestVersion,domain,pair:step.pair});
    });
  }

  function overlaps(a,b) {
    return a.x < b.x+b.w+2 && b.x < a.x+a.w+2 && a.y < b.y+b.h+2 && b.y < a.y+a.h+2;
  }
  function coversNode(box,node) {
    const x = clamp(node.x,box.x,box.x+box.w)-node.x;
    const y = clamp(node.y,box.y,box.y+box.h)-node.y;
    return x*x+y*y < (node.r+1)**2;
  }
  function pointerPills(ctx,cursors,merged,nodes,right,height,colors,ink) {
    const h = 17, pad = 6, size = 10.5, margin = 6;
    ctx.font = `650 ${size}px Consolas, "Microsoft YaHei", monospace`;
    const badges = (merged ? cursors.slice(0,1) : cursors).map(cursor => {
      const label = merged ? 'rt1=rt2' : cursor.role;
      const w = Math.ceil(ctx.measureText(label).width)+2*pad;
      const gap = merged ? 9 : 8, maxX = Math.max(margin,right-w);
      const left = cursor.x-cursor.r-gap-w, rightOfNode = cursor.x+cursor.r+gap;
      const leftFirst = !merged && cursor.role === 'rt1';
      let preferred = leftFirst ? left : rightOfNode;
      let alternate = leftFirst ? rightOfNode : left;
      if (preferred < margin || preferred > maxX) [preferred,alternate] = [alternate,preferred];
      return {label,w,h,x:clamp(preferred,margin,maxX),otherX:clamp(alternate,margin,maxX),
        y:cursor.y-h/2,down:leftFirst,tint:colors[merged ? 'rt2' : cursor.role],alpha:cursor.alpha};
    });
    if (badges.length === 2 && overlaps(...badges)) {
      badges[0].y += 10;
      badges[1].y -= 10;
    }
    const placed = [];
    for (const badge of badges) {
      const maxY = Math.max(3,height-h-3), maxX = Math.max(margin,right-badge.w);
      const columns = [...new Set([badge.x,badge.otherX,margin,maxX])];
      const rows = [badge.y];
      const direction = badge.down ? 1 : -1;
      for (let dy=h+3;dy<=height+h;dy+=h+3) rows.push(badge.y+dy*direction,badge.y-dy*direction);
      let box, fallback;
      for (const y of rows) {
        for (const x of columns) {
          const option = {...badge,x,y:clamp(y,3,maxY)};
          if (placed.some(previous => overlaps(option,previous))) continue;
          fallback ??= option;
          if (nodes.some(node => coversNode(option,node))) continue;
          box = option;
          break;
        }
        if (box) break;
      }
      box ??= fallback;
      if (!box) continue;
      placed.push(box);
      ctx.globalAlpha = box.alpha;
      ctx.beginPath();
      ctx.roundRect(box.x,box.y,box.w,h,4);
      ctx.fillStyle = box.tint; ctx.fill();
      glyph(ctx,box.x+box.w/2,box.y+h/2+.5,box.label,size,ink,'center',box.w-2*pad,650);
    }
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
        const {dark,line,fill,number,shared,contrast,pointer,labelBg} = palette();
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
        function stroke(a,b,tint,weight,dash = [],progress = 1) {
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(mix(a.x,b.x,progress),mix(a.y,b.y,progress));
          ctx.strokeStyle = tint; ctx.lineWidth = weight;
          ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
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
          stroke(a,b,tint+opacity,weight,reused ? [4,4] : [],progress);
          if (flow > 0 && flow < 1) {
            ctx.beginPath(); ctx.arc(mix(b.x,a.x,flow),mix(b.y,a.y,flow),2.5,0,arc);
            ctx.fillStyle = tint; ctx.fill();
          }
        }

        const radiusScale = Math.min(clamp(unit/54,.78,1.50),(4.56/Math.max(1,step.domain))*unit*.42/11);
        const radius = (raw,at,scale=1) => raw*at.perspective*radiusScale*Math.max(.15,scale);
        const nodes = marks.filter(mark => mark.type === 'sphere').map(node => {
          const at = project(node.at);
          return {...node,...at,r:radius(node.r,at,node.scale)};
        }).sort((a,b) => a.depth-b.depth);
        const aligned = (a,b) => Math.hypot(a.x-b.x,a.y-b.y) < .25;
        const cursors = marks.filter(mark => mark.type === 'pointer').map(mark => {
          const at = project(mark), node = nodes.find(n => n.id === mark.nodeId);
          const onNode = node && aligned(at,node);
          return {...mark,...at,onNode,r:radius(mark.r,at,onNode ? node.scale : 1),alpha:mark.alpha ?? 1};
        }).sort((a,b) => a.role.localeCompare(b.role));
        const targets = new Set(cursors.filter(cursor => cursor.onNode).map(cursor => cursor.nodeId));
        const [rt1,rt2] = cursors;
        // A shared pointer merges once both animated positions reach the same node.
        const merged = rt1 && rt2 && rt1.nodeId === rt2.nodeId && aligned(rt1,rt2);
        if (rt1 && rt2 && !merged) {
          ctx.globalAlpha = .5*Math.min(rt1.alpha,rt2.alpha);
          stroke(rt1,rt2,pointer.rt1,1.3,[2,4]);
        }
        for (const {id,v,h:heap,x,y,r,size,value,focus,hit,alpha=1} of nodes) {
          const index = colorIndex(v), tint = line[index], solid = latest(v);
          ctx.globalAlpha = alpha;
          ctx.beginPath(); ctx.arc(x,y,r,0,arc);
          ctx.fillStyle = solid ? tint : fill[index]; ctx.fill();
          ctx.strokeStyle = tint; ctx.lineWidth = active(v) && heap === 1 ? 2 : 1.1; ctx.stroke();
          if (focus && !targets.has(id)) {
            ctx.beginPath(); ctx.arc(x,y,r+3.4,0,arc);
            ctx.strokeStyle = tint+(hit ? 'c0' : '90'); ctx.lineWidth = 1.35; ctx.stroke();
          }
          glyph(ctx,x,y+.5,short(value),clamp(r*.86,6.5,size),
            solid ? contrast : number[index],'center',r*1.7,650);
        }
        for (const cursor of cursors) {
          const {role,x,y,r,alpha} = cursor;
          const tint = pointer[role];
          const offset = merged ? (role === 'rt1' ? 3.6 : 6.6) : 4.4;
          ctx.globalAlpha = alpha;
          ctx.beginPath(); ctx.arc(x,y,r+offset,0,arc);
          if (!merged) {
            ctx.strokeStyle = tint+'26'; ctx.lineWidth = 5.4; ctx.stroke();
          }
          ctx.strokeStyle = tint; ctx.lineWidth = merged ? 2 : 2.3; ctx.stroke();
        }
        pointerPills(ctx,cursors,merged,nodes,labelLeft-6,h,pointer,contrast);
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
