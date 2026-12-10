/* Perspective camera and version label rail adapted from PersistentTree3D.vue at 9c3846c. */
(() => {
  'use strict';
  const gap = .96;
  const palettes = {
    paper: {line:['#64748B','#1D4ED8','#047857','#BE123C','#B45309'], fill:['#F1F5F9','#EFF6FF','#ECFDF5','#FFF1F2','#FFFBEB'], label:'#FAF9F6', shared:'#0F766E', contrast:'#FFFFFF'},
    board: {line:['#A2ADC1','#58C4DD','#83C167','#FC6255','#F7C948'], fill:['#212935','#172C37','#213321','#352521','#362F1E'], label:'#0E1117', shared:'#5CD0B3', contrast:'#0E1117'},
  };
  const views = {'3d':{yaw:-.45,pitch:.39,zoom:1}, front:{yaw:0,pitch:.55,zoom:1}, top:{yaw:.08,pitch:1.44,zoom:1}};

  function attach(canvas,dark,onView) {
    const ctx = canvas.getContext('2d');
    const scheme = dark ? palettes.board : palettes.paper;
    const camera = {...views['3d']}, target = {...camera};
    const colorIndex = version => version ? 1 + (version-1)%4 : 0;
    const layerColor = version => scheme.line[colorIndex(version)];
    let data, pair, drag, frame;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(animate); };
    const zoom = ratio => { target.zoom = Math.max(.7,Math.min(1.58,target.zoom*ratio)); schedule(); };
    function choose(view) {
      Object.assign(target,views[view]);
      onView(view);
      schedule();
    }
    canvas.addEventListener('pointerdown',event => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {pointer:event.pointerId,x:event.clientX,y:event.clientY};
    });
    canvas.addEventListener('pointermove',event => {
      if (drag?.pointer !== event.pointerId) return;
      target.yaw += (event.clientX-drag.x)*.009;
      target.pitch = Math.max(-.8,Math.min(1.54,target.pitch-(event.clientY-drag.y)*.009));
      drag.x = event.clientX; drag.y = event.clientY;
      onView('3d');
      schedule();
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name,() => { drag = undefined; });
    canvas.addEventListener('wheel',event => { event.preventDefault(); zoom(event.deltaY<0 ? 1.1 : 1/1.1); },{passive:false});
    new ResizeObserver(schedule).observe(canvas);

    function render() {
      const width = canvas.clientWidth, height = canvas.clientHeight;
      if (!width || !height || !data) return;
      const dpr = devicePixelRatio || 1;
      const bw = Math.round(width*dpr), bh = Math.round(height*dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,width,height);
      const {yaw,pitch} = camera;
      const level = data.roots.length-1;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const unit = Math.min(width/8.7,height/Math.max(5.25,2.35+level*.975))*camera.zoom;
      const lastY = level*gap;
      const railWidth = 55;
      function project({x,y,z}) {
        y -= lastY/2;
        const xr = x*cy-z*sy, zr = z*cy+x*sy;
        const yr = y*cp-zr*sp;
        const depth = y*sp+zr*cp;
        const focal = Math.max(10,level*.9+5);
        const scale = focal/(focal-depth);
        return {x:(width-railWidth)*.50+xr*scale*unit,y:height*.51-yr*scale*unit,scale,depth};
      }
      function stroke(a,b,color,weight,dash = false) {
        const u = project(a), v = project(b);
        ctx.beginPath(); ctx.moveTo(u.x,u.y); ctx.lineTo(v.x,v.y);
        ctx.strokeStyle = color; ctx.lineWidth = weight;
        ctx.setLineDash(dash ? [4,4] : []); ctx.stroke(); ctx.setLineDash([]);
      }
      function world(node) {
        return {x:4.56*((node.l+node.r-1)/(2*data.domain)-.5),y:node.version*gap,z:-1.16+2.3*node.depth/Math.log2(data.domain)};
      }
      const active = version => pair.includes(version);
      const rail = width-railWidth;
      const planes = data.roots.map((_,i) => {
        const y = i*gap;
        const corners = [[-2.65,-1.52],[2.65,-1.52],[2.65,1.55],[-2.65,1.55]].map(([x,z]) => project({x,y,z}));
        return {i,y,corners,labelY:project({x:0,y,z:0}).y};
      });
      if (pitch < 0) planes.reverse();
      ctx.save();
      ctx.beginPath(); ctx.rect(0,0,rail-6,height); ctx.clip();
      for (const {i,y,corners} of planes) {
        const tone = layerColor(i);
        ctx.beginPath();
        corners.forEach((p,j) => j ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
        ctx.closePath();
        ctx.fillStyle = tone+(active(i) ? '22' : '0B'); ctx.fill();
        ctx.strokeStyle = tone+(active(i) ? '99' : '44'); ctx.lineWidth = active(i) ? 1.3 : .8; ctx.stroke();
        for (const x of [-2,-1,0,1,2]) stroke({x,y,z:-1.52},{x,y,z:1.55},tone+'28',.7);
        for (const z of [-1,0,1]) stroke({x:-2.65,y,z},{x:2.65,y,z},tone+'28',.7);
      }
      const nodes = new Map();
      function collect(node) {
        const key = `${node.version}:${node.h}`;
        if (nodes.has(key)) return;
        nodes.set(key,node);
        if (node.left) collect(node.left);
        if (node.right) collect(node.right);
      }
      data.roots.forEach(collect);
      const sorted = [...nodes.values()].map(node => ({node,at:project(world(node))})).sort((a,b) => a.at.depth-b.at.depth);
      for (const {node} of sorted) for (const child of [node.left,node.right]) {
        if (!child) continue;
        const shared = node.version !== child.version, latest = node.version === level && level > 0;
        const tone = shared ? scheme.shared+(latest ? 'BE' : '77') : layerColor(node.version)+(latest ? 'FF' : '83');
        stroke(world(node),world(child),tone,latest && !shared ? 2.6 : 1.3,shared);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const {node,at} of sorted) {
        const latest = node.version === level && level > 0;
        const radius = (latest ? 11 : 8)*at.scale* Math.max(.66,Math.min(1,unit/52));
        const tone = layerColor(node.version);
        ctx.beginPath(); ctx.arc(at.x,at.y,radius,0,2*Math.PI);
        ctx.fillStyle = latest ? tone : scheme.fill[colorIndex(node.version)]; ctx.fill();
        ctx.lineWidth = active(node.version) && node.h === 1 ? 2 : 1.1;
        ctx.strokeStyle = tone; ctx.stroke();
        ctx.fillStyle = latest ? scheme.contrast : tone;
        ctx.font = `650 ${latest ? 11 : 9}px Consolas, monospace`;
        const label = Math.abs(node.sum) >= 10000 ? node.sum.toExponential(0) : String(node.sum);
        ctx.fillText(label,at.x,at.y+.5,Math.max(10,radius*1.7));
      }
      ctx.restore();

      const labels = planes.sort((a,b) => a.labelY-b.labelY);
      const spacing = Math.min(18,(height-24)/Math.max(1,labels.length-1));
      const labelH = Math.min(15,spacing-1);
      let bound = 12;
      for (const label of labels) { label.labelY = Math.max(label.labelY,bound); bound = label.labelY+spacing; }
      bound = height-12;
      for (let i=labels.length-1; i>=0; i--) { labels[i].labelY = Math.min(labels[i].labelY,bound); bound = labels[i].labelY-spacing; }
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `650 ${Math.max(7,Math.min(11,labelH-3))}px Consolas, monospace`;
      const boxes = [];
      for (const label of labels) {
        const y = label.labelY-labelH/2;
        ctx.beginPath(); ctx.roundRect(rail,y,46,labelH,3);
        ctx.fillStyle = scheme.label; ctx.fill();
        ctx.strokeStyle = layerColor(label.i)+(active(label.i) ? 'A0' : '55'); ctx.lineWidth = .75; ctx.stroke();
        ctx.fillStyle = layerColor(label.i); ctx.fillText(`rt[${label.i}]`,rail+5,label.labelY+.5);
        boxes.push({x:rail,y,w:46,h:labelH});
      }
      canvas.dataset.labels = JSON.stringify(boxes);
      canvas.dataset.yaw = String(camera.yaw);
    }
    function animate() {
      frame = 0;
      let moving = false;
      for (const key of ['yaw','pitch','zoom']) {
        const delta = target[key]-camera[key];
        camera[key] = Math.abs(delta) < .002 ? target[key] : camera[key]+delta*.22;
        moving ||= Math.abs(delta) >= .002;
      }
      render();
      if (moving) schedule();
    }
    return {choose,zoom,show(step,selection) { data = step; pair = selection || step.pair; schedule(); }};
  }

  globalThis.PersistentCanvas = {attach};
})();
