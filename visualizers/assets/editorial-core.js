(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const id = document.body.dataset.module;
  const themed = path => `${path}?theme=${VizThemes.name}`;
  if (!id) {
    const cards = [...document.querySelectorAll('.gallery-card')].map(card => [card,card.getAttribute('href')]);
    const syncCards = () => { for (const [card,path] of cards) card.href = themed(path); };
    VizThemes.mount($('theme-control'));
    window.addEventListener('segtree-theme',syncCards);
    syncCards();
    return;
  }

  const {modules,trace,difference} = VizModel;
  const details = modules[id];
  const query = new URLSearchParams(location.search);
  const embed = query.get('embed') === '1';
  const persistent = id === '06-persistent-3d';
  const outer = id === '08-tree-of-trees';
  document.body.dataset.embed = String(embed);
  const views = [['3d','立体'],['front','正视'],['top','俯视']];
  const viewControls = persistent ? `<div class="views" aria-label="视角">${views.map(([key,label]) =>
    `<button id="view-${key}" type="button" aria-pressed="${key === '3d'}">${label}</button>`).join('')}</div>` : '';
  const presetOptions = details.presets.map(({name},i) => `<option value="${i}">${name}</option>`).join('');
  const operations = details.format ? `<label for="operations">操作</label>
    <textarea id="operations" rows="6" maxlength="3500" spellcheck="false" aria-describedby="syntax"></textarea>
    <div class="operation-tools"><small id="syntax">${details.format}</small>
      <div id="quick" class="quick" aria-label="追加操作"></div></div>` : '';
  const canvasId = persistent ? 'persistent' : 'diagram';
  const legendItems = {
    '01-build': [['blue','二分下潜'],['green','叶子赋值 / pushup']],
    '02-point-ops': [['blue','下潜路径 / 查询目标'],['green','修改目标 / 命中与回溯']],
    '03-range-query': [['blue','查询目标 / 部分相交'],['green','完全覆盖（返回）']],
    '04-lazy-range': [['blue','查询 / 下潜'],['green','单点修改 / 命中回溯'],['amber','区间修改 / lazy'],['peach','pushdown']],
    '05-dynamic-sparse': [['blue','开点 / 下潜'],['green','命中 / 更新回溯']],
    '06-persistent-3d': [['ptr-rt1','rt1（旧版）'],['ptr-rt2','rt2（新版）'],
      ['muted-ink','新建链','solid'],['ptr-shared','复用旧子树','dashed']],
    '07-permanent-tag': [['blue','下潜 / 路径累加'],['amber','永久标记'],['green','查询命中 / 交集']],
    '08-tree-of-trees': [['blue','部分相交'],['green','完全覆盖'],['amber','挂接标记']],
    '09-lichao': [['blue','原线段 g(x)'],['peach','新线段 f(x)'],['green','当前胜者']],
  };
  const legend = `<div class="legend" role="group" aria-label="图例">${legendItems[id].map(([color,label,kind='dot']) =>
    `<span class="legend-item"><span class="legend-swatch" data-kind="${kind}" style="--swatch: var(--${color})" aria-hidden="true"></span>${label}</span>`
  ).join('')}</div>`;

  $('app').innerHTML = `
    ${embed ? `<header class="embed-bar"><h1>${details.title}</h1>
      <div id="theme-control"></div>
      <a id="embed-full" target="_blank" rel="noopener" aria-label="新窗口打开">↗</a>
    </header>` : `<header class="top">
      <div class="title"><a class="back" href="./index.html" aria-label="返回总览">←</a><h1>${details.title}</h1></div>
      <div class="actions">
        <select id="preset" aria-label="教学预设">${presetOptions}<option value="custom" hidden>自定义</option></select>
        ${viewControls}
        <div id="theme-control"></div>
        <button id="copy-embed" type="button" title="复制博客 iframe 嵌入代码">嵌入</button>
      </div>
    </header>`}
    ${embed ? '' : legend}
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
    ${embed ? legend : ''}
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
    ${embed ? '' : `<aside id="custom" class="console" aria-label="输入与输出控制台">
      <form id="input-form">
        <label for="initial">${details.inputLabel}</label>
        <input id="initial" maxlength="250" spellcheck="false" autocomplete="off">
        ${operations}
        <div class="form-actions"><output id="status" role="alert"></output><button id="apply" type="submit">运行 ↵</button></div>
      </form>
      <section class="console-io" aria-labelledby="output-title">
        <h2 id="output-title">输出</h2>
        <div id="console-output" class="output-list" aria-live="polite"><span id="output-empty">—</span></div>
      </section>
    </aside><div class="copy-panel" id="copy-panel" hidden>
      <output id="embed-copy-status" aria-live="polite"></output>
      <textarea id="embed-code" rows="4" readonly hidden aria-label="嵌入代码"></textarea>
    </div>`}`;

  const canvas = $(canvasId);
  const player = persistent ? PersistentCanvas.attach(canvas,view => {
    for (const [key] of views) $(`view-${key}`).setAttribute('aria-pressed',String(key === view));
  }) : VizDiagram.attach(canvas,id);
  VizThemes.mount($('theme-control'));
  const presetField = $('preset'), initial = $('initial'), ops = $('operations'), inputForm = $('input-form');
  const outputList = $('console-output'), outputEmpty = $('output-empty');
  const progress = $('progress'), speed = $('speed'), play = $('play'), count = $('step-count');
  const pad = value => String(value).padStart(2,'0');
  let steps = [], index = 0, timer, playing = false, activeInput, pair, selected = null, baked = new Map();
  let outputRows = [];
  const playSpeed = () => Number(speed.value);
  const setStatus = message => { if ($('status')) $('status').textContent = message; };

  function formula(step) {
    if (step.formula) return step.formula;
    const {nodes,title,domain,focus,terms,result,range} = step;
    const node = nodes?.find(n => n.h === focus);
    if (result !== undefined) return `Σ = ${result ?? '−∞'}`;
    if (step.missing) return `[${step.missing.join(',')}] → 0`;
    if (title.startsWith('pushdown')) return `lazy[${focus}] → (lazy[${2*focus}], lazy[${2*focus+1}])  ·  lazy[${focus}] = 0`;
    if (step.split) return `ls[${focus}] = ${step.split[0]}  ·  rs[${focus}] = ${step.split[1]}`;
    if (terms?.length) return `Σ = ${terms.join(' + ')}`;
    if (step.x !== undefined) return `f(${step.x}) = ${step.best ?? '−∞'}`;
    if (step.segment) return `[${step.segment.join(',')}]`;
    if (node) {
      const bounds = `[${node.l},${node.r}]`;
      if (step.mode === 'basic') return `lazy${bounds} = ${node.tag}`;
      if (step.mode === 'full') return `v${bounds} = ${node.val}  ·  lazy${bounds} = ${node.tag}`;
      if (outer) return `X = ${bounds}  ·  id = ${focus}`;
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
    params.set('theme',VizThemes.name);
    return params;
  }
  function syncLinks() {
    if (embed) $('embed-full').href = `./${id}.html?${shareParams(false)}`;
    else document.querySelector('.back').href = themed('./index.html');
  }
  function prepareOutput() {
    if (!outputList) return;
    const hasQuery = steps.some(step => step.op.startsWith('Q'));
    outputRows = [];
    for (const [at,step] of steps.entries()) {
      if (step.result === undefined) continue;
      let command = step.op || (id === '01-build' ? 'build' : 'v[1]');
      if (!command.startsWith('Q') && step.op) {
        if (hasQuery || at !== steps.length-1) continue;
        command = 'v[1]';
      }
      const row = document.createElement('button');
      const label = document.createElement('span'), value = document.createElement('span');
      row.type = 'button';
      row.className = 'output-row';
      row.hidden = true;
      label.textContent = command;
      value.textContent = step.result ?? '−∞';
      row.append(label,value);
      row.addEventListener('click',() => { stop(); show(at); });
      outputRows.push({at,row});
    }
    outputList.replaceChildren(outputEmpty,...outputRows.map(({row}) => row));
    outputList.scrollTop = 0;
  }
  function updateOutput() {
    if (!outputList) return;
    let current;
    for (const {at,row} of outputRows) {
      row.hidden = at > index;
      if (at === index) {
        row.setAttribute('aria-current','step');
        current = row;
      } else row.removeAttribute('aria-current');
    }
    outputEmpty.hidden = outputRows.length > 0 && outputRows[0].at <= index;
    if (current && outputList.scrollHeight > outputList.clientHeight) {
      const gap = current.getBoundingClientRect().bottom-outputList.getBoundingClientRect().bottom;
      if (gap > 0) outputList.scrollTop += gap;
    }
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
    updateOutput();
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
    prepareOutput();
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
      if (initial) {
        initial.value = input.slice(0,initial.maxLength);
        if (ops) ops.value = commands.slice(0,ops.maxLength);
        setStatus(error.message);
      }
    }
  }
  async function copyEmbed() {
    const escape = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const src = location.protocol === 'file:' ? `./visualizers/${id}.html` : location.origin+location.pathname;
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
    $('outer-node').insertAdjacentHTML('beforeend',Array.from({length:7},(_,i) => `<option value="${i+1}">id=${i+1}</option>`).join(''));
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
  if (inputForm) {
    $('copy-embed').addEventListener('click',copyEmbed);
    presetField.addEventListener('change',() => setPreset(Number(presetField.value)));
    inputForm.addEventListener('submit',event => {
      event.preventDefault();
      const input = initial.value, commands = ops?.value ?? '';
      try {
        const next = runTrace(input,commands);
        activeInput = {input,ops:commands};
        presetField.value = 'custom';
        setStatus('');
        setTrace(next);
      } catch (error) { setStatus(error.message); }
    });
    if (ops) {
      ops.addEventListener('keydown',event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.isComposing) {
          event.preventDefault();
          inputForm.requestSubmit();
        }
      });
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
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, button, a')) return;
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepBy(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  initialize();
  window.addEventListener('segtree-theme',syncLinks);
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
