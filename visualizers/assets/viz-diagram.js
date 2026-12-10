/* The diagram description has no DOM dependency. Manim reads the same marks. */
(() => {
  'use strict';

  const paper = {bg:'#FAF9F6', card:'#FFFFFF', ink:'#14181F', muted:'#6B7280', rule:'#E5E7EB', blue:'#1D4ED8', green:'#047857', amber:'#B45309', red:'#BE123C', teal:'#0F766E', purple:'#64748B'};
  const board = {bg:'#0E1117', card:'#151B24', ink:'#ECEFF4', muted:'#A2ADC1', rule:'#2B3748', blue:'#58C4DD', green:'#83C167', amber:'#F7C948', red:'#FC6255', teal:'#5CD0B3', purple:'#9A72AC'};
  const width = 900, height = 500;
  const bounded = (value, min, max) => Math.min(max, Math.max(min,value));
  const short = value => Number.isFinite(value) && Math.abs(value) >= 100000 ? Number(value.toPrecision(4)).toExponential() : String(value ?? '·');

  function scene(id,step,dark = true,selected = null) {
    const colors = dark ? board : paper;
    const {muted,rule,ink,card,bg,blue,green,amber,red,teal,purple} = colors;
    const marks = [];
    const add = (type,opts) => marks.push({type,...opts});
    const line = (x1,y1,x2,y2,stroke = rule,weight = 1,dash = false,opacity = 1) => add('line',{x1,y1,x2,y2,stroke,width:weight,dash,opacity});
    const rect = (x,y,w,h,fill,stroke = rule,weight = 1,dash = false,opacity = 1) => add('rect',{x,y,w,h,fill,stroke,width:weight,dash,opacity});
    const circle = (x,y,r,fill,stroke,width = 1,opacity = 1) => add('circle',{x,y,r,fill,stroke,width,opacity});
    const text = (x,y,label,size = 16,fill = ink,anchor = 'start',weight = 500) => add('text',{x,y,text:String(label),size,fill,anchor,weight});
    const header = (x,y,label) => text(x,y,label,17,ink,'start',750);
    const centered = (x,y,label,size = 16,fill = ink) => text(x,y,label,size,fill,'middle',650);
    const formula = (value,color = green) => {
      if (!value) return;
      rect(28,450,844,35,card,rule);
      rect(28,450,3,35,color,color);
      text(43,468,value,Math.min(17,1200/value.length),color);
    };

    function tree(ns,opts = {}) {
      if (!ns?.length) return;
      const {x=35,y=90,w=830,h=300,focus=step.focus,tones=step.marks || {},kind='sum',dashed=false,clickable=false,sparse=false,maxDomain=step.domain} = opts;
      const deepest = Math.max(1,...ns.map(node => node.depth));
      const byHeap = {};
      const byDepth = {};
      const vertical = h/deepest;
      const nodeW = Math.min(kind === 'tag' ? 112 : 92, w / (clickable ? 4.4 : sparse ? 6 : maxDomain+0.35));
      const nodeH = Math.min(kind === 'tag' ? 41 : 38,vertical*.7);
      for (const n of ns) (byDepth[n.depth] ??= []).push(n);
      const layoutNode = n => {
        const row = byDepth[n.depth];
        const ratio = (n.l+n.r-1)/(2*maxDomain);
        const at = sparse && row.length > 1 ? .15 + .70 * row.indexOf(n)/(row.length-1) : ratio;
        return {x:x+at*w,y:y+n.depth*vertical};
      };
      for (const n of ns) byHeap[n.h] = {node:n,...layoutNode(n)};
      const isStale = n => {
        if (!dashed) return false;
        let h = Math.floor(n.h/2);
        while (h) {
          if (byHeap[h]?.node.tag) return true;
          h = Math.floor(h/2);
        }
        return false;
      };
      for (const n of ns) {
        const at = byHeap[n.h], parent = byHeap[Math.floor(n.h/2)];
        if (parent) line(parent.x,parent.y+nodeH/2,at.x,at.y-nodeH/2,isStale(n) ? amber : tones[n.h] && tones[n.h] !== 'muted' ? colors[tones[n.h]] : rule,tones[n.h] ? 1.7 : 1,isStale(n));
      }
      for (const n of ns) {
        const at = byHeap[n.h];
        const active = n.h === focus;
        const stale = isStale(n);
        const color = colors[tones[n.h]] || (active ? blue : n.tag ? amber : rule);
        const showTag = kind === 'tag' || Boolean(n.tag);
        const value = kind === 'outer' ? `p = ${n.h}` : kind === 'tag' ? `${step.mode === 'basic' ? '' : `v ${short(n.val)} · `}t ${short(n.tag)}` : short(n.sum);
        rect(at.x-nodeW/2,at.y-nodeH/2,nodeW,nodeH,card,stale ? amber : color,active ? 2.3 : 1,stale);
        if (clickable) marks.at(-1).focus = n.h;
        if (vertical < 25) {
          centered(at.x,at.y,`${n.id ?? n.h} · ${value}`,Math.min(11,vertical*.58),active ? blue : ink);
        } else {
        const sparseBounds = maxDomain > 1000000 ? `#${n.id}` : `#${n.id} · ${n.l === n.r ? n.l : `${n.l}–${n.r}`}`;
        const raw = sparse ? sparseBounds : `${kind === 'outer' ? 'X ' : ''}[${n.l},${n.r}]`;
          centered(at.x,at.y-8,raw,Math.max(8,Math.min(11,(nodeW-6)*1.65/raw.length)),active ? blue : muted);
          const label = !['tag','outer'].includes(kind) && showTag ? `${value} | t ${short(n.tag)}` : value;
          centered(at.x,at.y+8,label,Math.max(8,Math.min(15,(nodeW-6)*1.6/label.length)),tones[n.h] && tones[n.h] !== 'muted' ? color : ink);
          if (id === '01-build') centered(at.x,at.y+nodeH/2+12,`p=${n.h}`,10,muted);
        }
      }
    }

    function arrayRow(x,y,w,values,highlight = () => false,tone = red) {
      const cell = (w-4)/values.length;
      values.forEach((value,i) => {
        const active = highlight(i+1);
        const left = x+i*cell;
        rect(left,y,cell-4,36,card,active ? tone : rule,active ? 1.8 : 1);
        centered(left+(cell-4)/2,y+18,short(value),Math.min(16,cell*.39),active ? tone : ink);
        centered(left+(cell-4)/2,y+50,i+1,11,muted);
      });
    }

    if (id === '00-intro') {
      const [l,r] = step.range || [];
      line(450,20,450,416);
      header(26,40,'前缀和'); header(475,40,'线段树');
      text(26,66,'单点修改 O(n) · 区间查询 O(1)',15,red);
      text(475,66,'单点修改 O(log n) · 区间查询 O(log n)',15,green);
      text(26,115,'原数组 a[i]',13,muted);
      arrayRow(26,133,405,step.values,i => !step.isQuery && i>=l && i<=r,blue);
      text(26,220,'前缀和 s[i]',13,muted);
      arrayRow(26,238,405,step.prefix,i => step.isQuery ? i === r || i === l-1 : i >= l,step.isQuery ? green : red);
      tree(step.nodes,{x:483,y:119,w:387,h:230});
      text(26,326,step.isQuery ? '本次读取' : '本次重算',14,muted);
      text(122,326,step.prefixWork ?? 0,23,red);
      text(475,386,'本次访问',14,muted); text(570,386,step.treeWork ?? 0,23,green);
      text(26,386,`累计触及 ${step.totals[0]} 项`,16,red);
      text(690,386,`累计访问 ${step.totals[1]} 节点`,16,green);
      formula(step.isQuery ? `s[${r}] − s[${l-1}]   ${step.formula || ''}` : step.formula);
    } else if (id === '05-dynamic-sparse') {
      header(28,33,`稀疏树 [1, ${step.domain}]`);
      header(585,33,`节点池  ·  tot = ${step.allocated || 0}`);
      line(564,20,564,418);
      tree(step.nodes,{x:30,y:93,w:515,h:306,sparse:true});
      if (!step.nodes.length) centered(285,228,'rt = 0',34,muted);
      const columns = [600,674,758,813,852];
      ['id','[L,R]','v','ls','rs'].forEach((label,i) => centered(columns[i],75,label,13,muted));
      const sorted = [...step.nodes].sort((a,b) => a.id-b.id);
      const focusIndex = sorted.findIndex(node => node.h === step.focus);
      const start = bounded(focusIndex-5,0,Math.max(0,sorted.length-10));
      sorted.slice(start,start+10).forEach((n,row) => {
        const y = 105+row*30;
        if (n.h === step.focus) rect(579,y-12,294,25,card,blue);
        else line(580,y+14,873,y+14);
        [n.id,n.l === n.r ? n.l : `${n.l}–${n.r}`,short(n.sum),n.leftId || 0,n.rightId || 0].forEach((value,i) => centered(columns[i],y,value,i === 1 && String(value).length>13 ? 8 : 12,n.h === step.focus ? blue : ink));
      });
      if (sorted.length > 10) text(585,419,`显示 ${start+1}–${Math.min(start+10,sorted.length)} / ${sorted.length}`,12,muted);
      if (step.missing) formula(`ls / rs = 0  →  [${step.missing.join(', ')}] 返回 0，不开点`,amber);
      else if (step.result !== undefined) formula(`区间和 = ${step.result}`);
    } else if (id === '08-tree-of-trees') {
      const current = selected ?? step.focus;
      const cell = 49;
      const ox = 43, oy = 129;
      header(28,35,'矩阵'); header(298,35,'外层 X 树'); header(597,35,`内层 Y 树 · p = ${current}`);
      line(277,20,277,426); line(577,20,577,426);
      const [x1,x2,y1,y2] = step.selection || [];
      const max = Math.max(1,...step.grid.flat().map(Math.abs));
      step.grid.forEach((row,i) => {
        centered(ox-14,oy+i*cell+cell/2,`x${i+1}`,12,muted);
        centered(ox+i*cell+cell/2,oy-16,`y${i+1}`,12,muted);
        row.forEach((value,j) => {
          const active = x1<=i+1 && i+1<=x2 && y1<=j+1 && j+1<=y2;
          const tone = value < 0 ? red : green;
          rect(ox+j*cell,oy+i*cell,cell-3,cell-3,card,active ? blue : rule,active ? 1.6 : 1);
          if (value) rect(ox+j*cell+2,oy+i*cell+2,cell-7,cell-7,tone,tone,.5,false,.09+.26*Math.abs(value)/max);
          const label = short(value);
          centered(ox+j*cell+23,oy+i*cell+23,label,Math.min(14,68/label.length),value ? tone : muted);
        });
      });
      tree(step.nodes,{x:300,y:117,w:240,h:208,kind:'outer',focus:current,clickable:true});
      for (const [name,y] of [['val',72],['tag',259]]) {
        text(597,y,`${name} 树`,15,step.field === name ? amber : muted);
        tree(step.inner[current][name],{x:608,y:y+32,w:253,h:111,kind:'tag',tones:step.focus === current && step.field === name ? step.innerMarks : {},focus:0});
      }
      formula(step.formula || (step.result !== undefined ? `矩形和 = ${step.result}` : '点击外层 X 节点查看 val 树与 tag 树'),step.result === undefined ? blue : green);
    } else if (id === '09-lichao') {
      const graph = {x:67,y:76,w:765,h:322};
      const fns = step.lines;
      const values = fns.flatMap(n => [n.k*n.l+n.b,n.k*n.r+n.b]);
      const low = Math.min(0,...values), high = Math.max(1,...values);
      const pad = Math.max(1,(high-low)*.12);
      const x = value => graph.x + (value-1)/(step.domain-1)*graph.w;
      const y = value => graph.y + (high+pad-value)/(high-low+2*pad)*graph.h;
      for (let i=0; i<=5; i++) {
        const value = high+pad - (high-low+2*pad)*i/5;
        const at = graph.y+graph.h*i/5;
        line(graph.x,at,graph.x+graph.w,at);
        text(graph.x-8,at,short(Number(value.toPrecision(3))),11,muted,'end');
      }
      const tick = Math.ceil(step.domain/16);
      for (let p=1; p<=step.domain; p++) if ((p-1)%tick === 0 || p === step.domain) {
        line(x(p),graph.y,x(p),graph.y+graph.h);
        centered(x(p),graph.y+graph.h+20,p,12,muted);
      }
      function band(bounds,color,dash) {
        if (!bounds) return;
        const left = Math.max(graph.x,x(bounds[0]) - 6);
        const right = Math.min(graph.x+graph.w,x(bounds[1]) + 6);
        if (dash) rect(left,graph.y+1,right-left,graph.h-2,bg,color,2,true,.85);
        else rect(left,graph.y,right-left,graph.h,color,color,1,false,.13);
      }
      band(step.hold,green,false); band(step.pass,red,true);
      line(graph.x,y(0),graph.x+graph.w+18,y(0),muted,1.4);
      line(graph.x,graph.y+graph.h,graph.x,graph.y-15,muted,1.4);
      text(853,y(0),'x',15); text(graph.x+7,graph.y-19,'y',15);
      const plot = (fn,tone,weight,opacity) => {
        if (fn.l === fn.r) circle(x(fn.l),y(fn.k*fn.l+fn.b),4,tone,tone,1,opacity);
        else line(x(fn.l),y(fn.k*fn.l+fn.b),x(fn.r),y(fn.k*fn.r+fn.b),tone,weight,false,opacity);
      };
      fns.forEach((fn,i) => plot(fn,[blue,amber,teal,purple][i%4],2,.45));
      if (step.g) plot(step.g,blue,3,1);
      if (step.f) plot(step.f,amber,3,1);
      if (step.winner) plot(step.winner,green,3.5,1);
      if (step.mid !== undefined) {
        line(x(step.mid),graph.y,x(step.mid),graph.y+graph.h,blue,1.2,true);
        centered(x(step.mid),graph.y-13,`m=${step.mid}`,13,blue);
        for (const [fn,tone] of [[step.f,amber],[step.g,blue]]) if (fn) circle(x(step.mid),y(fn.k*step.mid+fn.b),5,card,tone,2);
      }
      if (step.x !== undefined) {
        line(x(step.x),graph.y,x(step.x),graph.y+graph.h,teal,2,true);
        if (step.best !== null) circle(x(step.x),y(step.best),6,green,green);
      }
      text(480,37,step.g ? `g(x) = ${step.g.k}x ${step.g.b < 0 ? '−' : '+'} ${Math.abs(step.g.b)}` : '',15,blue);
      text(660,37,step.f ? `f(x) = ${step.f.k}x ${step.f.b < 0 ? '−' : '+'} ${Math.abs(step.f.b)}` : '',15,amber);
      header(28,35,'线段与上包络');
      formula(step.formula || (step.x !== undefined ? `x = ${step.x}    max = ${step.best ?? '−∞'}` : step.segment && `当前节点 [${step.segment.join(', ')}]`));
    } else if (id !== '06-persistent-3d') {
      const isQuery = id === '03-range-query';
      const permanent = id === '07-permanent-tag';
      const hasSide = isQuery || permanent;
      const labels = {'01-build':'堆式编号与区间和','02-point-ops':'节点区间与区间和','03-range-query':'递归访问路径','04-lazy-range':'区间和与 lazy','07-permanent-tag':'永久保留的节点标记'};
      header(28,35,labels[id]);
      if (step.range) text(hasSide ? 595 : 710,35,`操作区间 [${step.range.join(', ')}]`,15,muted);
      tree(step.nodes,{x:34,w:hasSide ? 530 : 830,y:86,h:286,kind:permanent ? 'tag' : 'sum',dashed:id === '04-lazy-range'});
      if (isQuery) {
        line(570,20,570,416);
        text(598,86,'每层访问节点数',17,ink);
        for (let i = 0; i <= Math.max(...step.nodes.map(n => n.depth)); i++) {
          const y = 124+i*48, count = step.visits?.[i] || 0;
          text(597,y,`深度 ${i}`,14,muted);
          for (let j = 0; j < 4; j++) rect(668+j*36,y-10,27,20,j<count ? blue : card, j<count ? blue : rule);
          text(824,y,`${count}/4`,14,muted);
        }
        text(599,382,`暂计  ${step.terms?.join(' + ') || '—'}`,14,green);
      }
      if (permanent) {
        line(570,20,570,416);
        text(595,89,step.mode === 'basic' ? '根到叶的标记贡献' : '区间交集',17,ink);
        const n = step.nodes.find(row => row.h === step.focus);
        const ranges = [[n && [n.l,n.r],blue,'当前节点 [L,R]'],[step.range,amber,'操作区间 [ql,qr]'],[step.overlap,green,'交集']];
        ranges.forEach(([range,tone,label],row) => {
          const y = 153+row*71;
          text(595,y-19,label,14,muted);
          for (let i=1; i<=step.domain; i++) {
            const active = range && range[0]<=i && i<=range[1];
            const cell = 271/step.domain;
            rect(595+(i-1)*cell,y,cell-4,27,active ? tone : card,active ? tone : rule);
            centered(595+(i-.5)*cell-2,y+14,i,12,active ? bg : muted);
          }
        });
        if (step.len) text(595,385,`交集长度 len = ${step.len}`,16,green);
      }
      formula(step.formula || (id === '01-build' && step.split ? `p << 1 = ${step.split[0]}     p << 1 | 1 = ${step.split[1]}` : step.result !== undefined && `结果 = ${step.result}`));
    }
    return {width,height,marks};
  }

  globalThis.VizDiagram = {scene,paper,board};
})();
