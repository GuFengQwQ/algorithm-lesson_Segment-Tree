/* Stable-ID geometry for the planar demonstrations. */
(() => {
  'use strict';
  const {colors:C, clamp, short, pigment, glyph, sphere, barHeight, intervalBar, arc, frame} = VizCanvas;
  const width = 960, height = 500;
  const ordinary = new Set(['01-build','02-point-ops','03-range-query','04-lazy-range']);

  function scene(id,step,selected,layout = {}) {
    const marks = [];
    const put = (type,id,options) => marks.push({type,id,...options});
    const line = (id,x1,y1,x2,y2,stroke=C.edge,width=1,options={}) => put('line',id,{x1,y1,x2,y2,stroke,width,...options});
    const text = (id,x,y,value,size=14,fill=C.ink,align='center') => put('text',id,{x,y,value:String(value),size,fill,align});
    const rect = (id,x,y,w,h,fill,alpha) => put('rect',id,{x,y,w,h,fill,alpha});
    const dot = (id,x,y,r,fill) => put('dot',id,{x,y,r,fill});
    const tones = {blue:C.blue,green:C.green,amber:C.amber,red:C.red,teal:C.teal,muted:C.edge};

    function intervals() {
      const query = id === '03-range-query', lazy = id === '04-lazy-range';
      const x = query ? 46 : 64, w = query ? 556 : 832, y = 104, h = 296;
      const depth = Math.max(1,Math.ceil(Math.log2(step.domain)));
      const pitch = h/depth, barH = clamp(pitch*.44,30,42);
      const unitW = w/step.domain, gap = clamp(unitW*.14,5,10);
      const grid = k => x+k*unitW;
      const baselineY = y+h+barH/2+24;
      const active = step.marks ?? {};
      const down = step.title.startsWith('pushdown'), up = step.title.includes('pushup');
      const operation = step.op.split(' ',1)[0];
      const targetTint = operation === 'RANGE' ? C.amber : operation === 'ADD' ? C.green : C.blue;
      const [ql,qr] = step.range ?? [];
      const bars = new Map(step.nodes.map(node => {
        const {l,r,h:heap,depth:level} = node;
        const left = grid(l-1)+gap/2, right = grid(r)-gap/2;
        const focus = heap === step.focus, role = active[heap];
        const visited = focus || (role && role !== 'muted');
        const stroke = tones[role] ?? (focus ? C.blue : node.tag ? C.amber : C.quiet);
        const il = Math.max(l,ql), ir = Math.min(r,qr);
        const cutLeft = Number(il > l), cutRight = Number(ir < r);
        const partial = Math.max(cutLeft,cutRight);
        const slice = visited && il <= ir ? {
          x1:cutLeft ? grid(il-1) : left, x2:cutRight ? grid(ir) : right,
          fill:partial ? targetTint : operation === 'RANGE' ? C.amber : C.green,
          partial,cutLeft,cutRight,alpha:1,
        } : null;
        const rectW = right-left;
        return [heap,{x:(left+right)/2,y:y+level*pitch,w:rectW,h:barH,
          value:node.sum,label:`[${l},${r}]`,labelWidth:Math.max(rectW,unitW-3),
          dividers:Array.from({length:r-l},(_,i) => grid(l+i)),
          heap:id === '01-build' ? heap : null,tag:lazy ? node.tag : 0,focus,stroke,
          emphasis:Number(Boolean(visited || node.tag)),tint:!step.range && visited ? .11 : 0,slice,
          pulse:focus && (up || role === 'green'),
        }];
      }));

      line('ruler',x,baselineY,grid(step.domain),baselineY,C.surface,.9,{underNodes:true});
      for (let i=1;i<=step.domain;i++) text(`ruler/${i}`,grid(i-.5),baselineY+13,i,11,C.muted);
      if (step.range) {
        const targetY = y-barH/2-34;
        const tx1 = grid(ql-1)+gap/2, tx2 = grid(qr)-gap/2;
        for (const [key,k] of [['left',ql-1],['right',qr]]) {
          line(`target/${key}`,grid(k),targetY,grid(k),baselineY,targetTint,1,
            {dash:[3,4],alpha:.28,fade:true,underNodes:true});
        }
        put('rect','target/bar',{x:tx1,y:targetY-2,w:tx2-tx1,h:4,fill:targetTint,fade:true,underNodes:true});
        text('target/label',(tx1+tx2)/2,targetY-12,ql === qr ? `[${ql}]` : `[${ql}, ${qr}]`,12,targetTint);
      }
      for (const node of step.nodes) {
        const parentHeap = Math.floor(node.h/2), parent = bars.get(parentHeap), child = bars.get(node.h);
        if (!parent) continue;
        const transfer = (down || up) && parentHeap === step.focus;
        const stale = lazy && step.nodes.some(other => other.depth < node.depth && other.l <= node.l && node.r <= other.r && other.tag);
        const stroke = transfer ? (down ? C.peach : C.green) : stale ? C.amber : tones[active[node.h]] ?? C.edge;
        line(`main/e${node.h}`,parent.x,parent.y+barH/2,child.x,child.y-barH/2,stroke,transfer ? 1.8 : 1.5,
          {dash:stale,flow:transfer ? 1 : 0,reverse:up,create:true,underNodes:true,barLink:[`main/n${parentHeap}`,`main/n${node.h}`]});
      }
      for (const [heap,bar] of bars) put('bar',`main/n${heap}`,bar);

      if (query) {
        line('split',626,64,626,baselineY,C.surface);
        text('d',676,y-27,'d',13,C.muted);
        text('visits',849,y-27,'visits',13,C.muted);
        for (let i=0;i<=depth;i++) {
          const cy = y+i*pitch, count = step.visits?.[i] ?? 0;
          text(`depth/${i}`,676,cy,i,14,C.muted);
          for (let j=0;j<4;j++) dot(`visit/${i}/${j}`,722+j*27,cy,3.5,j<count ? C.blue : C.edge);
          text(`count/${i}`,849,cy,`${count}/4`,13,C.muted);
        }
        if (step.terms?.length) put('text','terms',{x:662,y:baselineY+13,value:`Σ  ${step.terms.map(short).join(' + ')}`,
          size:14,fill:C.green,align:'left',max:256});
      }
    }

    function tree(name,nodes,config) {
      const {x,y,w,h,sparse=false,kind='sum',focus=step.focus,active=step.marks ?? {},depth=Math.ceil(Math.log2(step.domain))} = config;
      const rows = new Map();
      for (const node of nodes) {
        if (!rows.has(node.depth)) rows.set(node.depth,[]);
        rows.get(node.depth).push(node.h);
      }
      const crowded = layout.crowded ?? Math.max(1,...Array.from(rows.values(),row => row.length));
      const radius = Math.min(config.radius ?? 24,w/(2.65*(sparse ? crowded : step.domain)),h/(2.2*Math.max(1,depth)));
      const at = new Map(nodes.map(node => {
        const row = (layout.rows ?? rows).get(node.depth);
        const pos = sparse && step.domain > 64 ? (row.indexOf(node.h)+1)/(row.length+1) : (node.l+node.r-1)/(2*step.domain);
        return [node.h,{x:x+w*pos,y:y+h*node.depth/Math.max(1,depth)}];
      }));
      const stale = node => {
        if (id !== '04-lazy-range') return false;
        return nodes.some(other => other.depth < node.depth && other.l <= node.l && node.r <= other.r && other.tag);
      };
      const down = step.title.startsWith('pushdown');
      const up = step.title.includes('pushup') || id === '05-dynamic-sparse' && step.title === '回溯更新区间和';
      for (const node of nodes) {
        const child = at.get(node.h), parent = at.get(Math.floor(node.h/2));
        if (!parent) continue;
        const dx = child.x-parent.x,dy = child.y-parent.y,d = Math.hypot(dx,dy);
        const r = Math.min(radius,d*.44);
        const transfer = (down || up) && Math.floor(node.h/2) === focus;
        const dashed = stale(node);
        line(`${name}/e${node.h}`,parent.x+dx/d*r,parent.y+dy/d*r,child.x-dx/d*r,child.y-dy/d*r,
          transfer ? (down ? C.peach : C.green) : dashed ? C.amber : tones[active[node.h]] ?? C.edge,
          transfer ? 1.8 : 1.15,{dash:dashed,flow:transfer ? 1 : 0,reverse:up,create:true});
      }
      for (const node of nodes) {
        const pos = at.get(node.h), focused = node.h === focus;
        const fill = tones[active[node.h]] ?? (focused ? C.blue : node.tag ? C.amber : C.quiet);
        const value = kind === 'outer' ? node.h : kind === 'tag' ? (step.mode === 'basic' || name === 'tag' ? node.tag : node.val) : node.sum;
        const range = sparse && step.domain > 64 ? `id=${node.id}` : `[${node.l},${node.r}]`;
        const lazyNote = node.tag && kind !== 'outer' && name !== 'tag' && step.mode !== 'basic';
        const note = lazyNote ? `lazy=${short(node.tag)}` : id === '01-build' ? `id=${node.h}` : '';
        put('sphere',`${name}/n${node.h}`,{...pos,r:radius,stroke:fill,value:short(value),label:!sparse || radius >= 10 ? range : '',
          note,noteWidth:lazyNote ? w/step.domain-8 : null,focus:focused,accent:fill !== C.quiet && fill !== C.edge,
          pulse:focused && (up || active[node.h] === 'green'),hit:kind === 'outer' ? node.h : null});
      }
    }

    if (ordinary.has(id)) {
      intervals();
    } else if (id === '05-dynamic-sparse') {
      text('domain',70,58,`[1, ${step.domain}]`,16,C.muted,'left');
      text('pool',620,58,`tot = ${step.allocated ?? 0}`,16,C.blue,'left');
      line('split',594,54,594,448,C.surface);
      const depth = Math.ceil(Math.log2(step.domain));
      tree('sparse',step.nodes,{x:54,y:95,w:512,h:332,sparse:true,depth,radius:22});
      if (!step.nodes.length) text('null',310,250,'rt = 0',31,C.muted);
      const columns = [638,707,791,843,891];
      ['id','[L,R]','v','ls','rs'].forEach((value,i) => text(`pool/c${i}`,columns[i],102,value,12,C.muted));
      const sorted = [...step.nodes].sort((a,b) => a.id-b.id);
      const start = clamp(sorted.findIndex(node => node.h === step.focus)-5,0,Math.max(0,sorted.length-10));
      sorted.slice(start,start+10).forEach((node,i) => {
        const at = 130+i*29, hot = node.h === step.focus;
        line(`pool/l${node.id}`,621,at+14,904,at+14,hot ? C.blue : C.surface,.75);
        [node.id,node.l === node.r ? node.l : `${node.l}–${node.r}`,short(node.sum),node.leftId ?? 0,node.rightId ?? 0].forEach((value,col) => {
          text(`pool/${node.id}/${col}`,columns[col],at,value,col === 1 && String(value).length > 12 ? 8 : 12,hot ? C.blue : C.ink);
        });
      });
      if (sorted.length > 10) text('pool/page',620,438,`${start+1}–${Math.min(start+10,sorted.length)} / ${sorted.length}`,12,C.muted,'left');
    } else if (id === '08-tree-of-trees') {
      const current = selected ?? step.focus;
      const ox = 87, oy = 170, size = 43;
      const [x1,x2,y1,y2] = step.selection ?? [];
      const max = Math.max(1,...step.grid.flat().map(Math.abs));
      text('matrix',65,77,'A[x,y]',17,C.ink,'left');
      text('outer',327,77,'X',20,C.sapphire,'left');
      text('inner',655,77,`Y  ·  id = ${current}`,17,C.ink,'left');
      line('split/a',297,65,297,438,C.surface);
      line('split/b',626,65,626,438,C.surface);
      for (let i=0;i<=step.domain;i++) {
        line(`grid/h${i}`,ox,oy+i*size,ox+step.domain*size,oy+i*size,C.edge,.7);
        line(`grid/v${i}`,ox+i*size,oy,ox+i*size,oy+step.domain*size,C.edge,.7);
      }
      step.grid.forEach((row,i) => {
        text(`x/${i}`,ox-15,oy+(i+.5)*size,i+1,11,C.muted);
        text(`y/${i}`,ox+(i+.5)*size,oy-16,i+1,11,C.muted);
        row.forEach((value,j) => {
          const key = `${i}/${j}`, x = ox+j*size, y = oy+i*size;
          const hot = x1<=i+1 && i+1<=x2 && y1<=j+1 && j+1<=y2;
          const tint = value < 0 ? C.red : C.green;
          if (value) rect(`matrix/f${key}`,x+1,y+1,size-2,size-2,tint,.07+.18*Math.abs(value)/max);
          if (hot) line(`matrix/u${key}`,x+4,y+size-3,x+size-4,y+size-3,C.sapphire,1.5);
          text(`matrix/v${key}`,x+size/2,y+size/2,short(value),Math.min(15,66/short(value).length),value ? tint : C.muted);
        });
      });
      tree('outer',step.nodes,{x:327,y:152,w:270,h:226,kind:'outer',focus:current});
      for (const [name,y] of [['val',132],['tag',301]]) {
        text(`inner/${name}`,655,y-16,name,13,step.field === name ? C.amber : C.muted,'left');
        tree(name,step.inner[current][name],{x:654,y:y+12,w:258,h:112,kind:'tag',radius:16,
          active:step.focus === current && step.field === name ? step.innerMarks : {},focus:0});
      }
    } else if (id === '09-lichao') {
      const graph = {x:105,y:91,w:749,h:315};
      const [low,high] = layout.extent ?? [0,1];
      const pad = Math.max(1,(high-low)*.12);
      const x = value => graph.x+(value-1)/(step.domain-1)*graph.w;
      const y = value => graph.y+(high+pad-value)/(high-low+2*pad)*graph.h;
      for (let i=0;i<=5;i++) {
        const level = graph.y+graph.h*i/5, value = high+pad-(high-low+2*pad)*i/5;
        line(`grid/h${i}`,graph.x,level,graph.x+graph.w,level,C.surface);
        text(`tick/y${i}`,graph.x-11,level,short(Number(value.toPrecision(3))),11,C.muted,'right');
      }
      for (let p=1;p<=step.domain;p++) if ((p-1)%Math.ceil(step.domain/16) === 0 || p === step.domain) {
        line(`grid/v${p}`,x(p),graph.y,x(p),graph.y+graph.h,C.surface);
        text(`tick/x${p}`,x(p),graph.y+graph.h+20,p,11,C.muted);
      }
      if (step.hold) rect('hold',x(step.hold[0]),graph.y,Math.max(3,x(step.hold[1])-x(step.hold[0])),graph.h,C.green,.08);
      if (step.pass) for (const [i,p] of step.pass.entries()) line(`contest/${i}`,x(p),graph.y,x(p),graph.y+graph.h,C.red,1.4,{dash:true});
      line('axis/x',graph.x,y(0),graph.x+graph.w+18,y(0),C.quiet,1.1);
      line('axis/y',graph.x,graph.y+graph.h,graph.x,graph.y-14,C.quiet,1.1);
      text('x',884,y(0),'x',14);
      text('y',graph.x,graph.y-28,'y',14);
      for (const fn of step.lines) {
        const stroke = fn.id === step.winner?.id ? C.green : fn.id === step.f?.id ? C.peach : fn.id === step.g?.id ? C.blue : C.teal;
        const weight = stroke === C.teal ? 1.5 : 2.8;
        if (fn.l === fn.r) dot(`fn/${fn.id}`,x(fn.l),y(fn.k*fn.l+fn.b),4,stroke);
        else line(`fn/${fn.id}`,x(fn.l),y(fn.k*fn.l+fn.b),x(fn.r),y(fn.k*fn.r+fn.b),stroke,weight,{create:true});
      }
      if (step.mid !== undefined) {
        line('midpoint',x(step.mid),graph.y,x(step.mid),graph.y+graph.h,C.blue,1.1,{dash:true});
        text('mid/label',x(step.mid),graph.y-13,`m=${step.mid}`,12,C.blue);
        for (const [fn,fill] of [[step.f,C.peach],[step.g,C.blue]]) if (fn) dot(`mid/${fn.id}`,x(step.mid),y(fn.k*step.mid+fn.b),4,fill);
      }
      if (step.x !== undefined) {
        line('read',x(step.x),graph.y,x(step.x),graph.y+graph.h,C.teal,1.4,{dash:true});
        if (step.best !== null) dot('best',x(step.x),y(step.best),5,C.green);
      }
      for (const [name,fn,fill,x] of [['g',step.g,C.blue,558],['f',step.f,C.peach,740]]) {
        if (fn) text(`equation/${name}`,x,58,`${name}(x) = ${short(fn.k)}x ${fn.b < 0 ? '−' : '+'} ${short(Math.abs(fn.b))}`,12,fill,'left');
      }
    } else {
      if (id === '07-permanent-tag') {
        tree('main',step.nodes,{x:65,y:104,w:529,h:294,kind:'tag'});
        line('split',620,74,620,425,C.surface);
        const node = step.nodes.find(n => n.h === step.focus);
        const rows = [[node && [node.l,node.r],C.blue,'[L,R]'],[step.range,C.amber,'[ql,qr]'],[step.overlap,C.green,'∩']];
        rows.forEach(([range,tint,label],i) => {
          const y = 130+i*98,w = 228/step.domain;
          text(`interval/${i}`,662,y-25,label,14,C.muted,'left');
          line(`interval/base${i}`,662,y+12,890,y+12,C.edge);
          for (let p=1;p<=step.domain;p++) {
            const active = range && range[0]<=p && p<=range[1], cx = 662+(p-.5)*w;
            if (active) line(`interval/active${i}/${p}`,cx-w*.5,y+12,cx+w*.5,y+12,tint,2);
            text(`interval/${i}/${p}`,cx,y,p,13,active ? tint : C.muted);
          }
        });
      }
    }
    return frame(marks);
  }

  function attach(canvas,id) {
    let transform, hits;
    const player = VizCanvas.attach(canvas,{
      paint(ctx,marks,step,w,h) {
        const scale = Math.min(w/width,h/height)*.98;
        const x = (w-width*scale)/2,y = (h-height*scale)/2;
        transform = {x,y,scale}; hits = [];
        ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
        const bars = ordinary.has(id) ? new Map(marks.filter(mark => mark.type === 'bar').map(mark => [mark.id,mark])) : null;
        for (const mark of marks) {
          ctx.globalAlpha = mark.alpha ?? 1;
          const {type,x,y,r,fill} = mark;
          if (type === 'line') {
            let {x1,y1,x2,y2} = mark;
            if (mark.barLink) {
              const [parent,child] = mark.barLink.map(key => bars.get(key));
              if (parent) { x1 = parent.x; y1 = parent.y+barHeight(parent)/2; }
              if (child) { x2 = child.x; y2 = child.y-barHeight(child)/2; }
            }
            const progress = mark.create ? mark.progress ?? 1 : 1;
            const stroke = pigment(mark.stroke);
            ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x1+(x2-x1)*progress,y1+(y2-y1)*progress);
            const gap = mark.dashGap ?? (mark.dash ? 5 : 0);
            const dash = Array.isArray(mark.dash) ? mark.dash : gap > 0 ? [4,gap] : [];
            ctx.strokeStyle = stroke; ctx.lineWidth = mark.width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
            if (mark.flow > 0 && mark.flow < 1) {
              const t = mark.reverse ? 1-mark.flow : mark.flow;
              const px = x1+(x2-x1)*t, py = y1+(y2-y1)*t;
              const flowColor = pigment(mark.flowStroke ?? mark.stroke);
              ctx.beginPath(); ctx.arc(px,py,7,0,arc); ctx.fillStyle = flowColor+'35'; ctx.fill();
              ctx.beginPath(); ctx.arc(px,py,2.6,0,arc); ctx.fillStyle = flowColor; ctx.fill();
            }
          } else if (type === 'sphere') {
            sphere(ctx,mark);
            if (mark.hit) hits.push(mark);
          } else if (type === 'bar') intervalBar(ctx,mark);
          else if (type === 'text') glyph(ctx,x,y,mark.value,mark.size,fill,mark.align,mark.max);
          else if (type === 'rect') { ctx.fillStyle = pigment(fill); ctx.fillRect(x,y,mark.w,mark.h); }
          else { ctx.beginPath(); ctx.arc(x,y,r,0,arc); ctx.fillStyle = pigment(fill); ctx.fill(); }
        }
        ctx.restore();
      },
      hit(x,y) {
        if (!transform) return null;
        const {x:ox,y:oy,scale} = transform;
        return hits.find(n => Math.hypot(n.x-(x-ox)/scale,n.y-(y-oy)/scale) <= n.r+5)?.hit;
      },
    });
    return {...player,bake(steps,selected) {
      const layout = {};
      if (id === '05-dynamic-sparse') {
        layout.rows = new Map();
        for (const node of steps.at(-1).nodes) {
          if (!layout.rows.has(node.depth)) layout.rows.set(node.depth,[]);
          layout.rows.get(node.depth).push(node.h);
        }
        layout.crowded = Math.max(1,...Array.from(layout.rows.values(),row => row.length));
      }
      if (id === '09-lichao') {
        const values = steps.at(-1).lines.flatMap(n => [n.k*n.l+n.b,n.k*n.r+n.b]);
        layout.extent = [Math.min(0,...values),Math.max(1,...values)];
      }
      return steps.map(step => scene(id,step,selected,layout));
    }};
  }
  globalThis.VizDiagram = {attach,scene};
})();
