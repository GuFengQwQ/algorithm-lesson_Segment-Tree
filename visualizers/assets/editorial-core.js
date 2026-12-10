(() => {
  'use strict';
  const {modules,trace,difference} = VizModel;
  const $ = id => document.getElementById(id);
  const id = document.body.dataset.module;
  const motion = document.body.dataset.version === 'manim';
  const edition = motion ? 'manim' : 'editorial';
  const alternate = motion ? 'editorial' : 'manim';
  const details = modules[id];

  if (!details) {
    $('modules').innerHTML = Object.entries(modules).map(([key,module]) => `<li>
      <span class="module-number">${key.slice(0,2)}</span><span class="module-title">${module.title}</span>
      <a href="./editorial/${key}.html" aria-label="${module.title} · 几何">几何</a>
      <a href="./manim/${key}.html" aria-label="${module.title} · 动效">动效</a>
    </li>`).join('');
    return;
  }

  const query = new URLSearchParams(location.search);
  const embed = query.get('embed') === '1';
  const persistent = id === '06-persistent-3d';
  const outer = id === '08-tree-of-trees';
  document.body.dataset.embed = String(embed);
  const alternateLabel = motion ? '几何版' : '动效版';
  const views = [['3d','立体'],['front','正视'],['top','俯视']];
  const viewControls = persistent ? `<div class="views" aria-label="视角">${views.map(([key,label]) =>
    `<button id="view-${key}" type="button" aria-pressed="${key === '3d'}">${label}</button>`).join('')}</div>` : '';
  const presetOptions = details.presets.map(({name},i) => `<option value="${i}">${name}</option>`).join('');
  const operations = details.format ? `<label for="operations">操作</label>
    <textarea id="operations" rows="4" maxlength="3500" spellcheck="false" aria-describedby="syntax"></textarea>
    <small id="syntax">${details.format}</small><div id="quick" class="quick" aria-label="追加操作"></div>` : '';
  const canvasId = persistent ? 'persistent' : 'diagram';

  $('app').innerHTML = `
    ${embed ? `<header class="embed-bar"><h1>${details.title}</h1>
      <a id="embed-switch">${motion ? '几何' : '动效'}</a>
      <a id="embed-full" target="_blank" rel="noopener" aria-label="新窗口打开">↗</a>
    </header>` : `<header class="top">
      <div class="title"><a class="back" href="../index.html" aria-label="返回总览">←</a><h1>${details.title}</h1></div>
      <div class="actions">
        <select id="preset" aria-label="教学预设">${presetOptions}<option value="custom" hidden>自定义</option></select>
        <button id="input-toggle" type="button" aria-expanded="false" aria-controls="custom">输入</button>
        ${viewControls}
        <a id="alternate">${alternateLabel}</a>
        <button id="copy-embed" type="button">嵌入</button>
      </div>
    </header>`}
    <main class="stage">
      <canvas id="${canvasId}" class="diagram" role="img" aria-label="${details.title}"></canvas>
      ${embed ? viewControls : ''}
      ${persistent ? `<div class="comparison" aria-label="版本差分">
        <select id="newer" aria-label="新版本"></select><span>−</span>
        <select id="older" aria-label="旧版本"></select><output id="diff"></output>
      </div>` : ''}
      ${outer ? '<label class="outer-picker"><span>X</span><select id="outer-node" aria-label="外层节点"><option value="auto">自动</option></select></label>' : ''}
      ${persistent ? '<div class="zoom"><button id="zoom-out" type="button" aria-label="缩小">−</button><button id="zoom-in" type="button" aria-label="放大">＋</button></div>' : ''}
    </main>
    <output class="formula" id="step-formula" aria-live="polite"></output>
    <footer class="transport" aria-label="播放控制">
      <button id="prev" type="button" aria-label="上一步" title="上一步">‹</button>
      <button id="play" type="button" aria-pressed="false" aria-label="播放" title="播放">▶</button>
      <button id="next" type="button" aria-label="下一步" title="下一步">›</button>
      <button id="reset" type="button" aria-label="重置" title="重置">↺</button>
      <input id="progress" type="range" min="0" value="0" aria-label="步骤进度">
      <output id="step-count" for="progress"></output>
      <select id="speed" aria-label="播放倍速"><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="1.5">1.5x</option><option value="2">2x</option></select>
    </footer>
    ${embed ? '' : `<section id="custom" class="drawer" aria-label="自定义输入" hidden>
      <form id="input-form">
        <label for="initial">${details.inputLabel}</label>
        <input id="initial" maxlength="250" spellcheck="false" autocomplete="off">
        ${operations}
        <output id="status" role="alert"></output>
        <div class="drawer-actions"><button id="input-close" type="button">关闭</button><button id="apply" type="submit">运行 ↵</button></div>
      </form>
    </section><div class="copy-panel" id="copy-panel" hidden>
      <output id="embed-copy-status" aria-live="polite"></output>
      <textarea id="embed-code" rows="4" readonly hidden aria-label="嵌入代码"></textarea>
    </div>`}`;

  const canvas = $(canvasId);
  const player = persistent ? PersistentCanvas.attach(canvas,motion,view => {
    for (const [key] of views) $(`view-${key}`).setAttribute('aria-pressed',String(key === view));
  }) : VizDiagram.attach(canvas,motion,id);
  const presetField = $('preset'), initial = $('initial'), ops = $('operations'), drawer = $('custom');
  const progress = $('progress'), speed = $('speed'), play = $('play'), count = $('step-count');
  const pad = value => String(value).padStart(2,'0');
  let steps = [], index = 0, timer, playing = false, activeInput, pair, selected = null, baked = new Map();
  const playSpeed = () => Number(speed.value);
  const setStatus = message => { if ($('status')) $('status').textContent = message; };

  function formula(step) {
    if (step.formula) return step.formula;
    const {nodes,title,domain,focus,terms,result,range} = step;
    const node = nodes?.find(n => n.h === focus);
    if (result !== undefined) return `Σ = ${result ?? '−∞'}`;
    if (step.missing) return `[${step.missing.join(',')}] → 0`;
    if (title.startsWith('pushdown')) return `t[${focus}] → (t[${2*focus}], t[${2*focus+1}])  ·  t[${focus}] = 0`;
    if (step.split) return `ls[${focus}] = ${step.split[0]}  ·  rs[${focus}] = ${step.split[1]}`;
    if (terms?.length) return `Σ = ${terms.join(' + ')}`;
    if (step.x !== undefined) return `f(${step.x}) = ${step.best ?? '−∞'}`;
    if (step.segment) return `[${step.segment.join(',')}]`;
    if (node) {
      const bounds = `[${node.l},${node.r}]`;
      if (step.mode === 'basic') return `t${bounds} = ${node.tag}`;
      if (step.mode === 'full') return `v${bounds} = ${node.val}  ·  t${bounds} = ${node.tag}`;
      if (outer) return `X = ${bounds}  ·  p = ${focus}`;
      if (node.id) return `[${node.l},${node.r}]  ·  v[${node.id}] = ${node.sum}`;
      return node.sum == null ? bounds : `v${bounds} = ${node.sum}`;
    }
    if (range) return `[${range.join(',')}]`;
    if (id === '05-dynamic-sparse') return 'rt = 0';
    return nodes?.length ? `[1,${domain}]  ·  v[1] = ${nodes[0].sum ?? 0}` : `[1,${domain}]`;
  }

  function updatePair() {
    const step = steps[index];
    const opts = (from,to,value) => Array.from({length:to-from+1},(_,i) =>
      `<option value="${i+from}"${i+from === value ? ' selected' : ''}>rt[${i+from}]</option>`).join('');
    $('older').innerHTML = opts(0,pair[1],pair[0]);
    $('newer').innerHTML = opts(pair[0],step.roots.length-1,pair[1]);
    const [l,r] = step.range ?? [1,step.domain];
    const [a,b] = pair.map(v => difference(step.roots[v],l,r));
    $('diff').value = `[${l},${r}] · ${b} − ${a} = ${b-a}`;
    player.compare(pair);
  }
  function shareParams(frame) {
    const params = new URLSearchParams();
    if (frame) params.set('embed','1');
    for (const [key,value] of Object.entries(activeInput)) if (value !== '') params.set(key,value);
    params.set('step',index+1);
    return params;
  }
  function syncLinks() {
    const path = `../${alternate}/${id}.html`;
    $(embed ? 'embed-switch' : 'alternate').href = `${path}?${shareParams(embed)}`;
    if (embed) $('embed-full').href = `./${id}.html?${shareParams(false)}`;
  }
  function show(next) {
    index = Math.max(0,Math.min(steps.length-1,next));
    const step = steps[index], current = formula(step);
    $('step-formula').value = [step.op,current].filter(Boolean).join('   ·   ');
    progress.max = steps.length-1;
    progress.value = index;
    progress.setAttribute('aria-valuetext',`${index+1} / ${steps.length}`);
    count.value = `${pad(index+1)} / ${pad(steps.length)}`;
    $('prev').disabled = index === 0;
    $('next').disabled = index === steps.length-1;
    if (persistent) { pair = [...step.pair]; updatePair(); }
    player.show(index,playSpeed());
    syncLinks();
    schedule();
  }
  function getFrames() {
    if (!baked.has(selected)) {
      const started = performance.now();
      baked.set(selected,player.bake(steps,selected));
      canvas.dataset.bakeMs = (performance.now()-started).toFixed(2);
    }
    return baked.get(selected);
  }
  function runTrace(input,commands) {
    const started = performance.now();
    const result = trace(id,input,commands);
    canvas.dataset.traceMs = (performance.now()-started).toFixed(2);
    return result;
  }
  function setTrace(next,first = 0) {
    stop();
    selected = null;
    baked = new Map();
    steps = next;
    if (outer) $('outer-node').value = 'auto';
    if (persistent) { player.choose('3d'); player.compare(null); }
    const at = Math.max(0,Math.min(steps.length-1,first));
    player.load(getFrames(),at);
    show(at);
  }
  function setPreset(i,first=0) {
    const {input,ops:commands} = details.presets[i];
    if (presetField) presetField.value = i;
    if (initial) initial.value = input;
    if (ops) ops.value = commands;
    setStatus('');
    activeInput = {preset:i};
    setTrace(runTrace(input,commands),first);
  }
  function setPlaying(value) {
    playing = value;
    play.textContent = value ? 'Ⅱ' : '▶';
    const label = value ? '暂停' : '播放';
    play.setAttribute('aria-pressed',String(value));
    play.setAttribute('aria-label',label);
    play.title = label;
  }
  function stop() { clearTimeout(timer); setPlaying(false); }
  function schedule() {
    clearTimeout(timer);
    if (!playing) return;
    if (index === steps.length-1) { stop(); return; }
    timer = setTimeout(() => show(index+1),820/playSpeed());
  }
  function toggle() {
    if (playing) { stop(); return; }
    if (steps.length < 2) return;
    setPlaying(true);
    if (index === steps.length-1) show(0);
    else schedule();
  }
  function openDrawer(open,restore = true) {
    drawer.hidden = !open;
    $('input-toggle').setAttribute('aria-expanded',String(open));
    if (open) initial.focus();
    else if (restore) $('input-toggle').focus();
  }
  function initialize() {
    const preset = /^[012]$/.test(query.get('preset') ?? '') ? Number(query.get('preset')) : 0;
    const first = /^\d+$/.test(query.get('step') ?? '') ? Number(query.get('step'))-1 : 0;
    const mode = id === '07-permanent-tag' && /^(basic|full)$/.test(query.get('mode') ?? '') ? query.get('mode') : null;
    if (!query.has('input') && !query.has('ops') && !mode) { setPreset(preset,first); return; }
    const pick = details.presets[preset];
    let input = query.get('input') ?? pick.input;
    if (mode) {
      const size = /^(?:(?:basic|full)\s+)?([48])$/i.exec(input.trim());
      if (size) input = `${mode} ${size[1]}`;
    }
    const commands = query.get('ops') ?? pick.ops;
    try {
      const next = runTrace(input,commands);
      activeInput = {input,ops:commands,...(mode ? {mode} : {})};
      if (initial) initial.value = input;
      if (ops) ops.value = commands;
      if (presetField) presetField.value = 'custom';
      setTrace(next,first);
    } catch (error) {
      setPreset(preset,first);
      if (drawer) {
        initial.value = input.slice(0,initial.maxLength);
        if (ops) ops.value = commands.slice(0,ops.maxLength);
        setStatus(error.message);
        openDrawer(true);
      }
    }
  }
  async function copyEmbed() {
    const escape = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const src = location.protocol === 'file:' ? `./visualizers/${edition}/${id}.html` : location.origin+location.pathname;
    const panel = $('copy-panel'), field = $('embed-code'), status = $('embed-copy-status');
    field.value = `<iframe src="${escape(src+'?'+shareParams(true))}" title="${escape(details.title)}" width="100%" height="620" loading="lazy" style="display:block;border:0"></iframe>`;
    panel.hidden = false;
    field.hidden = true;
    try {
      await navigator.clipboard.writeText(field.value);
      status.value = '已复制';
    } catch {
      field.hidden = false;
      field.focus({preventScroll:true});
      field.select();
      if (document.execCommand?.('copy')) {
        field.hidden = true;
        $('copy-embed').focus();
        status.value = '已复制';
      } else status.value = 'Ctrl+C';
    }
    if (field.hidden) setTimeout(() => { if (field.hidden) panel.hidden = true; },1800);
  }

  function selectNode(value) {
    selected = value;
    $('outer-node').value = value ?? 'auto';
    player.load(getFrames(),index,true);
  }
  if (outer) {
    $('outer-node').insertAdjacentHTML('beforeend',Array.from({length:7},(_,i) => `<option value="${i+1}">p=${i+1}</option>`).join(''));
    $('outer-node').addEventListener('change',event => selectNode(event.target.value === 'auto' ? null : Number(event.target.value)));
    canvas.addEventListener('click',event => { const hit = player.point(event); if (hit) selectNode(hit); });
    canvas.addEventListener('pointermove',event => { canvas.style.cursor = player.point(event) ? 'pointer' : ''; });
  }
  if (persistent) {
    for (const [key] of views) $(`view-${key}`).addEventListener('click',() => player.choose(key));
    $('zoom-in').addEventListener('click',() => player.zoom(1.15));
    $('zoom-out').addEventListener('click',() => player.zoom(1/1.15));
    for (const key of ['older','newer']) $(key).addEventListener('change',() => {
      pair = [Number($('older').value),Number($('newer').value)];
      updatePair();
    });
  }
  if (drawer) {
    $('input-toggle').addEventListener('click',() => openDrawer(drawer.hidden));
    $('input-close').addEventListener('click',() => openDrawer(false));
    $('copy-embed').addEventListener('click',copyEmbed);
    presetField.addEventListener('change',() => { setPreset(Number(presetField.value)); openDrawer(false,false); });
    $('input-form').addEventListener('submit',event => {
      event.preventDefault();
      const input = initial.value, commands = ops?.value ?? '';
      try {
        const next = runTrace(input,commands);
        activeInput = {input,ops:commands};
        presetField.value = 'custom';
        setStatus('');
        setTrace(next);
        openDrawer(false);
      } catch (error) { setStatus(error.message); }
    });
    if (ops) {
      for (const form of details.format.split(' / ')) {
        const command = form.split(' ')[0];
        const example = details.presets.flatMap(preset => preset.ops.split('\n')).find(line => line.startsWith(command+' '));
        if (!example) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.command = command;
        button.textContent = `+ ${command}`;
        button.addEventListener('click',() => {
          const previous = ops.value.trimEnd();
          const prefix = previous ? previous+'\n' : '';
          if (prefix.length+example.length > ops.maxLength) return;
          ops.value = prefix+example;
          ops.focus();
          ops.setSelectionRange(prefix.length+command.length+1,ops.value.length);
        });
        $('quick').append(button);
      }
    }
    document.addEventListener('pointerdown',event => {
      if (!drawer.hidden && !drawer.contains(event.target) && !$('input-toggle').contains(event.target)) openDrawer(false,false);
    });
  }
  function stepBy(delta) { stop(); show(index+delta); }
  $('prev').addEventListener('click',() => stepBy(-1));
  $('next').addEventListener('click',() => stepBy(1));
  $('reset').addEventListener('click',() => {
    stop();
    if (persistent) player.choose('3d');
    if (outer && selected !== null) selectNode(null);
    show(0);
  });
  play.addEventListener('click',toggle);
  speed.addEventListener('change',schedule);
  progress.addEventListener('input',() => { stop(); show(Number(progress.value)); });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && drawer && !drawer.hidden) { openDrawer(false); return; }
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, button, a')) return;
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepBy(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  initialize();
  if (embed && window.parent !== window) {
    let lastHeight;
    const notify = () => {
      const height = document.documentElement.scrollHeight;
      if (height === lastHeight) return;
      lastHeight = height;
      window.parent.postMessage({type:'segtree-viz-height',height},'*');
    };
    new ResizeObserver(notify).observe($('app'));
    notify();
  }
})();
