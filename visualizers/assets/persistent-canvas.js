/* Persistent version planes and copy-on-write paths in perspective. */
(() => {
  'use strict';
  const {colors:C,mix,tone,pigment,clamp,arc,glyph,sphere,frame} = VizCanvas;
  const palette = [C.quiet,C.blue,C.green,C.peach,C.mauve,C.red,C.sapphire];
  const layerColor = v => palette[v ? 1+(v-1)%(palette.length-1) : 0];
  const gap = 1.12;
  const views = { '3d':{yaw:-.46,pitch:.48,zoom:1}, front:{yaw:0,pitch:.24,zoom:1}, top:{yaw:0,pitch:1.39,zoom:1} };
  const key = ({v,h}) => `${v}:${h}`;
  const ref = node => ({v:node.version,h:node.h});
  const edgeKey = (from,to) => `e/${key(from)}>${key(to)}`;
  const point = (x,y,z) => ({x,y,z});
  const plan = v => {
    const y = v*gap, width = 2.85, depth = 1.66;
    return {
      id:`p/${v}`,type:'plane',v,y,stroke:layerColor(v),
      corners:[point(-width,y,-depth),point(width,y,-depth),point(width,y,depth),point(-width,y,depth)],
      grid:[
        ...[-2,-1,0,1,2].map(x => [point(x,y,-depth),point(x,y,depth)]),
        ...[-1,0,1].map(z => [point(-width,y,z),point(width,y,z)]),
      ],
    };
  };
  function bake(steps) {
    const {domain} = steps[0];
    const levels = steps.at(-1).roots.length-1;
    const plans = Array.from({length:levels+1},(_,v) => plan(v));
    const coordinates = new Map();
    const pointAt = node => {
      const id = key(ref(node));
      if (!coordinates.has(id)) coordinates.set(id,point(
        5.06*((node.l+node.r-1)/(2*domain)-.5),
        node.version*gap+.115,
        -1.29+2.55*node.depth/Math.log2(domain),
      ));
      return coordinates.get(id);
    };
    return steps.map(step => {
      const marks = plans.slice(0,step.roots.length).map(mark => ({...mark,focus:step.pair.includes(mark.v)}));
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
          const dest = ref(child), to = key(dest), link = edgeKey(handle,dest);
          const shared = handle.v !== dest.v;
          const flow = id === parent && children.has(to);
          marks.push({
            id:link,type:'edge',a:at,b:pointAt(child),shared,stroke:shared ? C.teal : layerColor(handle.v),
            flow:flow ? 1 : 0,focus:flow || link === edge,width:shared ? 1.15 : 1.45,
          });
          collect(child);
        }
        const focus = id === parent || id === newNode || hits.has(id) || children.has(id);
        marks.push({
          id,type:'sphere',at,v:handle.v,value:node.sum,stroke:focus && id !== newNode ? C.green : layerColor(handle.v),
          label:`[${node.l},${node.r}]`,showRange:focus || (step.roots.length === 1 && node.h === 1),
          focus,pulse:id === parent,
        });
      }
      step.roots.forEach(collect);
      return frame(marks,{levels,pair:step.pair});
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
        const dark = VizThemes.dark, colors = VizThemes.colors;
        const {yaw,pitch,zoom} = camera;
        const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
        const rail = clamp(w*.085,48,100);
        const unit = Math.min((w-rail)/7.22,h/(4.05+gap*step.levels*.9))*zoom;
        const focal = Math.max(13,step.levels*1.45+8);
        const project = ({x,y,z}) => {
          y -= step.levels*gap/2;
          const xr = x*cy-z*sy,zr = z*cy+x*sy,yr = y*cp-zr*sp;
          const depth = y*sp+zr*cp, scale = focal/(focal-depth);
          return {x:(w-rail)*.514+xr*scale*unit,y:h*.49-yr*scale*unit,perspective:scale,depth};
        };
        const line = (a,b,tint,weight,dash = false,progress = 1) => {
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(mix(a.x,b.x,progress),mix(a.y,b.y,progress));
          ctx.strokeStyle = tint; ctx.lineWidth = weight; ctx.setLineDash(dash ? [5,5] : []); ctx.stroke(); ctx.setLineDash([]);
        };
        const selected = pair ?? step.pair;
        const labels = [];
        ctx.save();
        ctx.beginPath(); ctx.rect(0,0,w-rail+9,h); ctx.clip();
        const planes = marks.filter(m => m.type === 'plane')
          .map(m => ({...m,center:project(point(0,m.y,0))})).sort((a,b) => a.center.depth-b.center.depth || a.v-b.v);
        for (const plane of planes) {
          const {v,center,progress=1,alpha=1} = plane;
          const tint = pigment(plane.stroke);
          const active = selected.includes(v);
          ctx.globalAlpha = alpha*progress;
          const corners = plane.corners.map(project);
          ctx.beginPath();
          corners.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y)); ctx.closePath();
          const gradient = ctx.createLinearGradient(corners[0].x,corners[0].y,corners[2].x,corners[2].y);
          gradient.addColorStop(0,tint+(active ? '20' : '12'));
          gradient.addColorStop(1,dark ? tint+'08' : tone('#ffffff',tint,.4)+'26');
          ctx.fillStyle = gradient; ctx.fill();
          ctx.strokeStyle = tint+(active ? 'ac' : dark ? '58' : '78'); ctx.lineWidth = active ? 1.15 : .85; ctx.stroke();
          for (const [a,b] of plane.grid) line(project(a),project(b),tint+(active ? '38' : '28'),.65);
          line(corners[2],corners[3],tint+(active ? 'c0' : '87'),1.25);
          labels.push({v,y:center.y,tint,role:plane.stroke,active,alpha:alpha*progress});
        }
        for (const m of marks) {
          if (m.type !== 'edge') continue;
          const {focus,shared,alpha=1,progress=1,flow=0} = m;
          const stroke = pigment(m.stroke);
          const a = project(m.a), b = project(m.b);
          ctx.globalAlpha = alpha;
          const emphasis = focus || progress < 1;
          line(a,b,stroke+(emphasis ? 'f4' : dark ? 'b8' : 'ce'),m.width+(emphasis ? .55 : 0),shared,progress);
          if (flow > 0 && flow < 1) {
            const x = mix(b.x,a.x,flow),y = mix(b.y,a.y,flow);
            ctx.beginPath(); ctx.arc(x,y,7,0,arc); ctx.fillStyle = colors.green+'38'; ctx.fill();
            ctx.beginPath(); ctx.arc(x,y,2.8,0,arc); ctx.fillStyle = colors.green; ctx.fill();
          }
        }
        const nodes = marks.filter(mark => mark.type === 'sphere').map(mark => ({...mark,...project(mark.at)}));
        nodes.sort((a,b) => a.depth-b.depth);
        for (const node of nodes) {
          ctx.globalAlpha = node.alpha ?? 1;
          const r = clamp(unit*.164,5,16.5)*node.perspective;
          const growth = node.scale ?? 1;
          const projected = project(point(node.at.x,node.at.y-.115,node.at.z));
          ctx.beginPath(); ctx.ellipse(projected.x,projected.y+r*.48,r*1.09*growth,Math.max(1,r*.26*growth),0,0,arc);
          ctx.fillStyle = dark ? colors.crust+'85' : colors.quiet+'2b'; ctx.fill();
          sphere(ctx,{...node,r,label:node.showRange ? node.label : ''});
        }
        ctx.restore();

        labels.sort((a,b) => a.y-b.y || b.v-a.v);
        const spacing = Math.min(24,(h-36)/Math.max(1,labels.length-1));
        let bound = 18;
        for (const label of labels) { label.y = Math.max(label.y,bound); bound = label.y+spacing; }
        bound = h-18;
        for (let i=labels.length-1;i>=0;i--) { labels[i].y = Math.min(labels[i].y,bound); bound = labels[i].y-spacing; }
        const font = Math.max(5,Math.min(12,spacing-2));
        const labelX = w-rail+17;
        for (const {v,y,tint,role,active,alpha} of labels) {
          ctx.globalAlpha = alpha;
          line({x:labelX-11,y},{x:labelX-4,y},tint+(active ? 'ee' : '85'),1);
          glyph(ctx,labelX,y,`rt[${v}]`,font,active ? role : C.muted,'left',w-labelX-4);
        }
        ctx.globalAlpha = 1;
        canvas.dataset.labels = JSON.stringify(labels.map(({y,v}) => ({y:y-font/2,h:font,v})));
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
      target.zoom = clamp(target.zoom*ratio,.65,1.7);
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
      target.pitch = clamp(target.pitch-(event.clientY-drag.y)*.009,-.72,1.52);
      drag.x = event.clientX; drag.y = event.clientY;
      onView('3d');
      player.schedule();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,() => { drag = null; });
    canvas.addEventListener('wheel',event => { event.preventDefault(); zoom(event.deltaY<0 ? 1.1 : 1/1.1); },{passive:false});
    return {...player,bake,choose,zoom,compare(selection) { pair = selection; player.schedule(); }};
  }
  globalThis.PersistentCanvas = {attach,bake};
})();
