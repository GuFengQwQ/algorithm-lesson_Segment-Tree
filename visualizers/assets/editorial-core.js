(() => {
  'use strict';
  const {modules,trace,difference} = VizModel;
  const $ = id => document.getElementById(id);
  const id = document.body.dataset.module;
  const dark = document.body.dataset.version === 'manim';
  const edition = dark ? 'manim' : 'editorial';
  const alternate = dark ? 'editorial' : 'manim';
  const query = new URLSearchParams(location.search);
  const embed = query.get('embed') === '1';
  const onDisk = location.protocol === 'file:';
  const loopback = ['localhost','127.0.0.1'].includes(location.hostname);
  const canRenderLocally = dark && (onDisk || loopback);
  const is3D = id === '06-persistent-3d';
  const isOuter = id === '08-tree-of-trees';
  const details = modules[id];
  const ns = 'http://www.w3.org/2000/svg';
  const treeIcon = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 4v4M4 13v-3h10v3" fill="none" stroke="currentColor"/><circle cx="9" cy="3" r="2" fill="currentColor"/><circle cx="4" cy="14" r="2" fill="currentColor"/><circle cx="14" cy="14" r="2" fill="currentColor"/></svg>';

  if (!details) {
    if (onDisk) {
      $('lesson-link').href = '../lesson.md';
      $('lesson-link').hidden = false;
    }
    $('modules').innerHTML = Object.entries(modules).map(([key,module]) => `<article class="module-card">
      <span class="chapter-num">${key.slice(0,2)}</span><div><h2>${module.title}</h2><p>${module.summary}</p></div>
      <div class="module-links"><a href="./editorial/${key}.html" aria-label="${module.title} · 澄墨纸白">澄墨纸白 ↗</a><a href="./manim/${key}.html" aria-label="${module.title} · Manim">Manim ↗</a></div>
    </article>`).join('');
    return;
  }

  if (embed) document.body.dataset.embed = 'true';

  const keys = details.format ? `<label for="operations">操作序列</label><textarea id="operations" rows="3" maxlength="3500" spellcheck="false"></textarea><small>${details.format}</small><div class="quick" id="quick" aria-label="追加操作"></div>` : '';
  const cameraTools = `<button id="view-3d" type="button" aria-pressed="true">3D 立体</button><button id="view-front" type="button" aria-pressed="false">正视</button><button id="view-top" type="button" aria-pressed="false">俯视</button><button id="zoom-in" type="button" aria-label="放大">＋</button><button id="zoom-out" type="button" aria-label="缩小">−</button>`;
  const tone = (label,color) => `<span style="--tone:var(--${color})">${label}</span>`;
  const legends = {
    '00-intro': tone('朱红 · 前缀和重算','red')+tone('翠绿 · 线段树命中','green'),
    '01-build': tone('下潜 · 二分','blue')+tone('叶子赋值 / 回溯合并','green'),
    '02-point-ops': tone('下潜的唯一分支','blue')+tone('读写叶子 / 更新祖先','green'),
    '03-range-query': tone('部分相交','blue')+tone('完全覆盖','green')+tone('灰色 · 无交集或免下潜','edge'),
    '04-lazy-range': tone('完全覆盖','green')+tone('虚线 · 祖先有待下传标记','amber'),
    '05-dynamic-sparse': tone('已分配节点','blue')+tone('空指针 0 · 查询时保留','amber'),
    '06-persistent-3d': tone('实线 · 新建路径','blue')+tone('跨层虚线 · 复用旧子树','teal')+tone('圆内是区间和','edge'),
    '07-permanent-tag': tone('v · 区间和','blue')+tone('t · 永久标记','amber')+tone('交集','green'),
    '08-tree-of-trees': tone('点选 X 节点','blue')+tone('当前内层字段','amber')+tone('矩阵正值','green')+tone('负值','red'),
    '09-lichao': tone('原线 g','blue')+tone('待插线 f','amber')+tone('胜者占优','green')+tone('虚线 · 可能反超','red'),
  };

  $('app').innerHTML = `
    <nav class="nav"><div class="shell"><a class="back" href="../index.html">${treeIcon} 可视化总览</a>
      <div class="nav-actions">
        <span id="embed-copy-status" class="copy-status" aria-live="polite"></span>
        <button id="copy-embed" type="button">复制博客嵌入代码</button>
        <a class="alternate" id="alternate" href="../${alternate}/${id}.html">${dark ? '澄墨纸白版' : 'Manim 版'} ↗</a>
      </div></div></nav>
    <main class="shell module-page">
      ${embed ? `<header class="embed-bar">
        <h1>${details.title}</h1>
        <a id="embed-switch" href="../${alternate}/${id}.html?embed=1">切换版本 <span>· ${dark ? '澄墨' : 'Manim'}</span></a>
        <a id="embed-full" href="./${id}.html" target="_blank" rel="noopener">新窗口全屏打开 ↗</a>
      </header>` : '<textarea id="embed-code" class="embed-code" rows="3" readonly hidden aria-label="可手动复制的博客嵌入代码"></textarea>'}
      <header class="heading"><div><h1>${details.title}</h1><p>${details.summary}</p></div>
        <span class="edition">${dark ? 'MANIM COMMUNITY' : 'SWISS EDITORIAL INK'}</span></header>
      <div class="workbench">
        <div class="visual">
          <div class="stage-tools"><span class="engine" id="engine"></span>
            ${dark ? '<button id="interactive" type="button">实时画面</button><button id="film" type="button" hidden>返回影片</button>' : ''}
            ${is3D ? cameraTools : ''}
          </div>
          <div class="plane">
            ${dark ? '<video id="video" aria-label="Manim 动画" playsinline muted preload="auto" hidden></video>' : ''}
            ${is3D ? '<canvas id="persistent" role="img" aria-label="版本层、复制路径与跨层复用边" tabindex="0"></canvas>' : '<svg id="diagram" role="img" aria-label="算法步骤图" viewBox="0 0 900 500"></svg>'}
          </div>
          <div class="legend">${legends[id]}</div>
        </div>
        <aside class="rail">
          <section aria-label="输入">
            <h2><label for="preset">教学预设</label></h2>
            <select id="preset"><option value="0">${details.presets[0].name}</option><option value="1">${details.presets[1].name}</option><option value="2">${details.presets[2].name}</option><option value="custom" hidden>自定义输入</option></select>
            <details id="custom"><summary>自定义输入</summary><div class="custom-form">
              <label for="initial">${details.inputLabel}</label><input id="initial" maxlength="250" spellcheck="false">${keys}
              <div class="render-buttons"><button class="solid" id="apply" type="button">${dark ? '立即运行（3b1b 实时引擎）' : '运行自定义输入'}</button>
                ${canRenderLocally ? '<button id="bridge" type="button">真 Manim 后台渲染</button>' : ''}</div>
              ${dark ? '<label for="cli">Manim 命令</label><input id="cli" readonly aria-label="可复制的 Manim CLI 命令"><div class="render-buttons"><button id="copy-cli" type="button">复制命令</button></div>' : ''}
            </div></details>
            <p class="status" id="status" aria-live="polite"></p>
          </section>
          <section class="explanation" aria-live="polite">
            <h2>当前步骤</h2><div class="op" id="active-op" hidden></div>
            <h3 id="step-title"></h3><p id="step-detail"></p><p id="step-result" class="result" hidden></p>
          </section>
          ${is3D ? '<section><h2>版本差分</h2><div class="pair-controls"><label>旧版本 <select id="older"></select></label><label>新版本 <select id="newer"></select></label></div><p class="diff" id="diff"></p><div class="metrics"><div><strong id="versions"></strong><span>版本数</span></div><div><strong id="allocation"></strong><span>已分配节点</span></div><div><strong id="saving"></strong><span>较整树节省</span></div></div></section>' : ''}
        </aside>
      </div>
      <div class="transport" aria-label="播放控制">
        <button id="prev" type="button">← 上一步</button><button id="next" type="button">下一步 →</button>
        <button id="play" class="solid" type="button" aria-pressed="false">▶ 自动播放</button><button id="reset" type="button">重置</button>
        ${dark ? '<button id="replay" type="button" hidden>重播本步</button>' : ''}
        <input id="progress" type="range" min="0" value="0" aria-label="步骤进度"><output id="step-count" for="progress"></output>
        <select id="speed" aria-label="播放倍速"><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="1.5">1.5x</option><option value="2">2x</option></select>
        <span class="keys">← → 步进 · Space 播放</span>
      </div>
    </main>`;

  const ui = Object.fromEntries(['preset','custom','initial','operations','quick','apply','bridge','cli','copy-cli','status','active-op','step-title','step-detail','step-result','prev','next','play','reset','replay','step-count','progress','speed','diagram','persistent','engine','interactive','film','video','older','newer','diff','versions','allocation','saving'].map(key => [key,$(key)]));
  const camera = is3D ? PersistentCanvas.attach(ui.persistent,dark,view => {
    for (const name of ['3d','front','top']) $(`view-${name}`).setAttribute('aria-pressed',String(name === view));
  }) : null;
  let steps = [], index = 0, timer, playing = false, clips, useFilm = false;
  let focused = null, pair, bridgeSerial = 0;
  let activeInput;
  let preferFilm = query.get('engine') !== 'live';
  const video = ui.video;
  const diagram = ui.diagram || ui.persistent;
  const speed = () => Number(ui.speed.value);
  const status = (message,kind = 'error') => { ui.status.textContent = message; ui.status.dataset.kind = kind; };

  function stop() {
    playing = false;
    clearTimeout(timer);
    if (video && useFilm) video.pause();
    playLabel();
  }
  function playLabel() {
    ui.play.textContent = playing ? 'Ⅱ 暂停' : '▶ 自动播放';
    ui.play.setAttribute('aria-pressed',String(playing));
  }
  function scheduleLive() {
    clearTimeout(timer);
    if (playing && !useFilm) timer = setTimeout(advance,820/speed());
  }
  function advance() {
    if (index >= steps.length-1) stop();
    else present(index+1);
  }
  function previewVideo(restart = false) {
    if (restart && video.readyState >= 1) video.currentTime = 0;
    video.playbackRate = speed();
    video.play().catch(() => { if (playing && useFilm && video.error) showLive(); });
  }
  function toggle() {
    if (playing) { stop(); return; }
    if (steps.length < 2) return;
    playing = true;
    playLabel();
    if (index === steps.length-1) present(0);
    else if (useFilm) video.ended ? advance() : previewVideo();
    else scheduleLive();
  }
  function showLive() {
    if (!dark || !useFilm) return;
    useFilm = false;
    releaseVideo();
    draw();
    syncLinks();
    scheduleLive();
  }
  function releaseVideo() {
    video.removeAttribute('src');
    video.load();
  }
  function loadClip() {
    if (!useFilm) return;
    const src = clips[index];
    if (video.getAttribute('src') !== src) {
      video.src = src;
      video.load();
    }
    previewVideo(true);
  }

  function svgMark(mark) {
    const {type,opacity,fill,stroke,width,dash} = mark;
    const el = document.createElementNS(ns,type === 'poly' ? 'polygon' : type);
    const attrs = {fill:fill || 'none',stroke,opacity,'stroke-width':width,'stroke-dasharray':dash ? '5 5' : null};
    switch (type) {
      case 'line': Object.assign(attrs,{x1:mark.x1,y1:mark.y1,x2:mark.x2,y2:mark.y2}); break;
      case 'rect': Object.assign(attrs,{x:mark.x,y:mark.y,width:mark.w,height:mark.h,rx:mark.w > 10 && mark.h > 8 ? 4 : 0}); break;
      case 'circle': Object.assign(attrs,{cx:mark.x,cy:mark.y,r:mark.r}); break;
      case 'poly': attrs.points = mark.points.map(point => point.join(',')).join(' '); break;
      case 'text':
        Object.assign(attrs,{x:mark.x,y:mark.y,'dominant-baseline':'central','text-anchor':mark.anchor,'font-size':mark.size,'font-weight':mark.weight});
        el.textContent = mark.text;
        break;
    }
    Object.entries(attrs).forEach(([key,value]) => { if (value !== undefined && value !== null) el.setAttribute(key,value); });
    if (mark.focus) {
      el.dataset.focus = mark.focus;
      el.setAttribute('tabindex','0');
      el.setAttribute('role','button');
      el.setAttribute('aria-label',`查看 X 节点 ${mark.focus} 的内层树`);
    }
    return el;
  }

  function draw() {
    const step = steps[index];
    if (dark) {
      video.hidden = !useFilm;
      ui.interactive.hidden = !useFilm;
      ui.film.hidden = useFilm || !clips;
      ui.replay.hidden = !useFilm;
    }
    diagram.hidden = useFilm;
    if (useFilm) diagram.setAttribute('hidden','');
    else diagram.removeAttribute('hidden');
    ui.engine.textContent = dark ? useFilm ? '真 Manim · 分节影片' : '3b1b · 实时引擎' : is3D ? '主席树 3D' : '算法图解';
    if (useFilm) return;
    if (is3D) camera.show(step,pair);
    else {
      const state = VizDiagram.scene(id,step,dark,focused);
      const group = document.createElementNS(ns,'g');
      group.classList.add('pulse');
      group.append(...state.marks.map(svgMark));
      ui.diagram.replaceChildren(group);
      ui.diagram.setAttribute('aria-label',step.title);
    }
  }

  function drawPair() {
    const step = steps[index];
    const versions = step.roots.length;
    const options = (from,to,value) => Array.from({length:to-from+1},(_,i) => `<option${i+from === value ? ' selected' : ''} value="${i+from}">rt[${i+from}]</option>`).join('');
    ui.older.innerHTML = options(0,pair[1],pair[0]);
    ui.newer.innerHTML = options(pair[0],versions-1,pair[1]);
    const [l,r] = step.range || [1,step.domain];
    const [oldValue,newValue] = pair.map(v => difference(step.roots[v],l,r));
    ui.diff.textContent = `[${l}, ${r}]  ${newValue} − ${oldValue} = ${newValue-oldValue}`;
    ui.versions.textContent = versions;
    ui.allocation.textContent = step.allocated;
    ui.saving.textContent = step.fullCopy ? `${Math.round(100*(1-step.allocated/step.fullCopy))}%` : '—';
  }

  function present(next) {
    index = Math.max(0,Math.min(steps.length-1,next));
    const step = steps[index];
    ui['step-title'].textContent = step.title;
    ui['step-detail'].textContent = step.detail;
    ui['active-op'].hidden = !step.op;
    ui['active-op'].textContent = step.op;
    ui['step-result'].hidden = step.result === undefined;
    ui['step-result'].textContent = `结果  ${step.result ?? '−∞'}`;
    ui['step-count'].value = `${index+1} / ${steps.length}`;
    ui.progress.max = steps.length-1;
    ui.progress.value = index;
    ui.progress.setAttribute('aria-valuetext',`第 ${index+1} 步，共 ${steps.length} 步`);
    ui.prev.disabled = index === 0;
    ui.next.disabled = index === steps.length-1;
    if (is3D) { pair = [...step.pair]; drawPair(); }
    draw();
    syncLinks();
    loadClip();
    scheduleLive();
  }

  function setTrace(newSteps,sectionClips,first = 0) {
    stop();
    const wasFilm = useFilm;
    steps = newSteps;
    clips = sectionClips?.length === steps.length ? sectionClips : null;
    useFilm = Boolean(dark && clips && preferFilm);
    if (wasFilm && !useFilm) releaseVideo();
    focused = null;
    if (is3D) camera.choose('3d');
    present(first);
  }

  function input() { return {module:id,input:ui.initial.value,ops:ui.operations?.value ?? ''}; }
  function preset(index,first = 0) {
    bridgeSerial++;
    ui.bridge?.removeAttribute('disabled');
    const pick = details.presets[index];
    ui.preset.value = String(index);
    ui.initial.value = pick.input;
    if (ui.operations) ui.operations.value = pick.ops;
    activeInput = {preset:index};
    status('');
    refreshCLI();
    setTrace(trace(id,pick.input,pick.ops),globalThis.ManimSections?.[id]?.[index],first);
  }

  function shareParams(frame,version) {
    const params = new URLSearchParams();
    if (frame) params.set('embed','1');
    if (activeInput.preset !== undefined) params.set('preset',activeInput.preset);
    else {
      params.set('input',activeInput.input);
      if (activeInput.ops) params.set('ops',activeInput.ops);
    }
    params.set('step',index+1);
    if (version === 'manim' && dark) params.set('engine',useFilm ? 'video' : 'live');
    return params;
  }

  function syncLinks() {
    const path = `../${alternate}/${id}.html`;
    if (embed) {
      $('embed-switch').href = `${path}?${shareParams(true,alternate)}`;
      $('embed-full').href = `./${id}.html?${shareParams(false,edition)}`;
    } else {
      $('alternate').href = `${path}?${shareParams(false,alternate)}`;
    }
  }

  function htmlAttribute(value) {
    return value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }

  async function copyEmbed() {
    const params = shareParams(true,edition);
    const src = onDisk ? `./visualizers/${edition}/${id}.html?${params}` : `${location.origin}${location.pathname}?${params}`;
    const code = $('embed-code');
    const feedback = $('embed-copy-status');
    code.value = `<iframe src="${htmlAttribute(src)}" title="${htmlAttribute(details.title)}" width="100%" height="620" loading="lazy" style="display:block;border:0"></iframe>`;
    try {
      await navigator.clipboard.writeText(code.value);
      code.hidden = true;
      feedback.textContent = '已复制';
      return;
    } catch {
      code.hidden = false;
      code.focus({preventScroll:true});
      code.select();
    }
    if (document.execCommand?.('copy')) {
      code.hidden = true;
      $('copy-embed').focus({preventScroll:true});
      feedback.textContent = '已复制';
    } else {
      feedback.textContent = '代码已选中，可手动复制';
    }
  }

  function initialize() {
    const presetParam = query.get('preset');
    const initialPreset = /^[012]$/.test(presetParam ?? '') ? Number(presetParam) : 0;
    const stepParam = query.get('step');
    const first = /^\d+$/.test(stepParam ?? '') ? Math.max(0,Number(stepParam)-1) : 0;
    const withMode = id === '07-permanent-tag' && /^(basic|full)$/.test(query.get('mode') ?? '');
    if (!query.has('input') && !query.has('ops') && !withMode) {
      preset(initialPreset,first);
      return;
    }
    const pick = details.presets[initialPreset];
    let initial = query.get('input') ?? pick.input;
    if (withMode) {
      const size = /^(?:(?:basic|full)\s+)?([48])$/i.exec(initial.trim());
      if (size) initial = `${query.get('mode')} ${size[1]}`;
    }
    const operations = query.get('ops') ?? pick.ops;
    try {
      const result = trace(id,initial,operations);
      ui.initial.value = initial;
      if (ui.operations) ui.operations.value = operations;
      ui.preset.value = 'custom';
      activeInput = input();
      refreshCLI();
      setTrace(result,null,first);
    } catch (error) {
      preset(initialPreset,first);
      ui.initial.value = initial.slice(0,ui.initial.maxLength);
      if (ui.operations) ui.operations.value = operations.slice(0,ui.operations.maxLength);
      refreshCLI();
      ui.custom.open = true;
      status(error.message);
    }
  }

  function reportEmbedHeight() {
    if (!embed || window.parent === window) return;
    let reported = 0;
    const notify = () => {
      const height = document.documentElement.scrollHeight;
      if (height === reported) return;
      reported = height;
      window.parent.postMessage({type:'segtree-viz-height',height},'*');
    };
    new ResizeObserver(notify).observe($('app'));
    window.addEventListener('resize',notify);
    notify();
  }

  function customTrace() {
    try {
      const {input:initial,ops} = input();
      status('');
      return trace(id,initial,ops);
    } catch (error) { status(error.message); return null; }
  }
  function refreshCLI() {
    if (!dark) return;
    const bytes = new TextEncoder().encode(JSON.stringify(input()));
    const token = btoa(Array.from(bytes,byte => String.fromCharCode(byte)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    ui.cli.value = `python manim_scenes/render.py ${id} --data ${token}`;
  }
  async function copyCommand() {
    refreshCLI();
    ui.cli.focus();
    ui.cli.select();
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(ui.cli.value);
      else if (!document.execCommand('copy')) throw Error();
      status('已复制 Manim 命令。','info');
    } catch { status('命令已选中，可按 Ctrl+C 或 ⌘C 复制。','info'); }
  }

  ui.preset.addEventListener('change',() => preset(Number(ui.preset.value)));
  ui.apply.addEventListener('click',() => {
    const custom = customTrace();
    if (!custom) return;
    bridgeSerial++;
    ui.bridge?.removeAttribute('disabled');
    ui.preset.value = 'custom';
    ui.custom.open = false;
    activeInput = input();
    setTrace(custom);
  });
  if (ui.quick) {
    const commands = new Map();
    for (const example of details.presets) for (const row of example.ops.split('\n')) {
      const key = row.split(' ')[0];
      if (!commands.has(key)) commands.set(key,row);
    }
    for (const [op,example] of commands) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.command = op;
      button.textContent = `＋ ${op}`;
      button.addEventListener('click',() => {
        const pos = ui.operations.value.trimEnd();
        ui.operations.value = `${pos ? pos+'\n' : ''}${example}`;
        ui.operations.focus();
        ui.operations.setSelectionRange(ui.operations.value.length-example.length+op.length+1,ui.operations.value.length);
        refreshCLI();
      });
      ui.quick.append(button);
    }
  }
  ui.prev.addEventListener('click',() => { stop(); present(index-1); });
  ui.next.addEventListener('click',() => { stop(); present(index+1); });
  ui.reset.addEventListener('click',() => { stop(); focused = null; if (camera) camera.choose('3d'); present(0); });
  ui.play.addEventListener('click',toggle);
  ui.progress.addEventListener('input',() => { stop(); present(Number(ui.progress.value)); });
  ui.speed.addEventListener('change',() => { if (useFilm) video.playbackRate = speed(); else scheduleLive(); });
  document.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, button, summary, a, [role=button]')) return;
    if (event.code === 'Space') { event.preventDefault(); toggle(); }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); stop(); present(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  if (is3D) {
    for (const view of ['3d','front','top']) $(`view-${view}`).addEventListener('click',() => { showLive(); camera.choose(view); });
    $('zoom-in').addEventListener('click',() => { showLive(); camera.zoom(1.15); });
    $('zoom-out').addEventListener('click',() => { showLive(); camera.zoom(1/1.15); });
    const updatePair = () => {
      pair = [Number(ui.older.value),Number(ui.newer.value)];
      drawPair(); showLive(); draw();
    };
    ui.older.addEventListener('change',updatePair);
    ui.newer.addEventListener('change',updatePair);
  }
  if (isOuter) {
    function choose(event) {
      const element = event.target.closest('[data-focus]');
      if (!element) return;
      focused = Number(element.dataset.focus);
      draw();
      if (event.type === 'keydown') ui.diagram.querySelector(`[data-focus="${focused}"]`)?.focus();
    }
    ui.diagram.addEventListener('click',choose);
    ui.diagram.addEventListener('keydown',event => {
      if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); choose(event); }
    });
  }
  if (dark) {
    ui.interactive.addEventListener('click',() => { preferFilm = false; showLive(); });
    ui.film.addEventListener('click',() => {
      clearTimeout(timer);
      preferFilm = true;
      useFilm = Boolean(clips);
      draw();
      syncLinks();
      loadClip();
    });
    ui.replay.addEventListener('click',() => { stop(); previewVideo(true); });
    video.addEventListener('ended',() => { if (playing && useFilm) advance(); });
    video.addEventListener('error',() => { if (useFilm) { status('影片暂时无法加载，已切换实时引擎。'); showLive(); } });
    ui.initial.addEventListener('input',refreshCLI);
    ui.operations?.addEventListener('input',refreshCLI);
    ui['copy-cli']?.addEventListener('click',copyCommand);
    ui.bridge?.addEventListener('click',async () => {
      const custom = customTrace();
      if (!custom) return;
      const serial = ++bridgeSerial;
      const request = input();
      ui.bridge.disabled = true;
      status('正在连接本地 Manim 服务…','info');
      try {
        const clips = await ManimPlayer.render(request,message => { if (serial === bridgeSerial) status(message,'info'); },() => serial !== bridgeSerial);
        if (serial !== bridgeSerial) return;
        ui.preset.value = 'custom';
        ui.custom.open = false;
        activeInput = request;
        preferFilm = true;
        status('');
        setTrace(custom,clips);
      } catch (error) {
        if (serial === bridgeSerial) status(error.message);
      } finally { if (serial === bridgeSerial) ui.bridge.disabled = false; }
    });
  }
  $('copy-embed').addEventListener('click',copyEmbed);
  initialize();
  reportEmbedHeight();
})();
