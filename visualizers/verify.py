"""Verify local, hosted, and embedded lessons with Playwright Chromium."""

import argparse
import asyncio
import json
import os
import re
import subprocess
import sys
from contextlib import contextmanager
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from itertools import cycle
from pathlib import Path
from threading import Thread
from urllib.parse import parse_qs, unquote, urlencode, urlsplit

from playwright.async_api import async_playwright, expect


ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
VIEWPORT = {"width": 1280, "height": 720}
BLOG_VIEWPORT = {"width": 1280, "height": 800}
MOUNT = "/blog/segtree/visualizers/"
VISUALIZER_HOST = "segtree-viz.test"
BLOG_HOST = "segtree-blog.test"
THEMES = {"latte":"#eff1f5","frappe":"#303446"}
TITLES = (
    "线段树建树","单点查询/修改","区间查询",
    "区间修改","动态开点","主席树（可持久化线段树）","标记永久化","树套树","李超线段树",
)
# Screenshot step, custom input, operations, expected final result.
CASES = {
    "01-build": (12, "7, -3 2, 8, 1, 5", "", 20),
    "02-point-ops": (11, "9, -4 2, 8, 1", "Q 2\nADD 2 9\nQ 2", 5),
    "03-range-query": (8, "9, -4 2, 8, 1", "Q 1 1\nQ 2 5", 7),
    "04-lazy-range": (7, "9, -4 2, 8, 1", "RANGE 1 5 3\nRANGE 2 4 -5\nQ 2 4", 0),
    "05-dynamic-sparse": (19, "1000000000", "Q 1 7\nADD 987654321 -4\nADD 1 9\nQ 1 1000000000", 5),
    "06-persistent-3d": (32, "8", "ADD 2 4\nADD 8 6\nADD 1 5\nQ 2 3 1 8", 11),
    "07-permanent-tag": (8, "full 8", "RANGE 1 8 2\nRANGE 2 7 3\nRANGE 4 8 -1\nQ 3 5", 13),
    "08-tree-of-trees": (30, "4x4", "RECT 1 4 1 4 2\nRECT 2 3 2 4 -3\nQRECT 1 4 1 4", 14),
    "09-lichao": (5, "10", "INS 1 10 2 -3\nINS 2 9 -1 10\nQ 8", 13),
}

CHAPTER_TITLES = dict(zip(CASES,TITLES,strict=True))


def blog_html(url, title):
    return f'''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>{escape(title)}</title>
    <style>
      * {{ box-sizing:border-box }} body {{ margin:0; background:#fff; color:#14181f;
        font:15px/1.45 "Segoe UI","Microsoft YaHei",sans-serif }}
      main {{ max-width:860px; margin:27px auto 0 }} header {{ display:flex; justify-content:space-between;
        padding:0 0 8px; border-bottom:1px solid #e5e7eb; color:#4b5563; font-size:12px }}
      h1 {{ font-size:30px; margin:13px 0 4px; letter-spacing:-.025em }} p {{ margin:0 0 12px; color:#4b5563 }}
      iframe {{ display:block; border:1px solid #e5e7eb; box-sizing:content-box }}
      @media(max-width:900px) {{ main {{ margin-inline:16px }} }}
    </style><main><header><strong>算法笔记</strong><span>数据结构 / 线段树</span></header>
    <h1>{escape(title)}</h1><p>在下面的演示中逐步查看每次操作。</p>
    <iframe title="{escape(title)}" width="100%" height="620" src="{escape(url)}"></iframe></main>
    <script>
      const frame = document.querySelector('iframe');
      const origin = new URL(frame.src).origin;
      window.addEventListener('message', event => {{
        if (event.origin !== origin || event.source !== frame.contentWindow) return;
        if (event.data?.type !== 'segtree-viz-height' || !Number.isInteger(event.data.height)) return;
        document.body.dataset.reportedHeight = event.data.height;
      }});
    </script></html>'''


@contextmanager
def hosted_site():
    """Serve only the deployable directory under a blog's nested mount."""
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def translate_path(self, path):
            route = unquote(urlsplit(path).path)
            relative = route[len(MOUNT):] if route.startswith(MOUNT) else ".."
            target = (ROOT / relative).resolve()
            return str(target if target.is_relative_to(ROOT) else ROOT / ".test-not-found")

        def do_GET(self):
            route = urlsplit(self.path).path
            if self.headers.get("Host", "").split(":")[0] == BLOG_HOST:
                for (module,case),title,theme in zip(CASES.items(),TITLES,cycle(THEMES)):
                    params = {"embed":1,"step":case[0],"theme":theme}
                    if route == f"/article/{module}/":
                        path = f"http://{VISUALIZER_HOST}:{self.server.server_port}{MOUNT}{module}.html"
                        body = blog_html(f"{path}?{urlencode(params)}", title).encode("utf-8")
                        self.send_response(200)
                        self.send_header("Content-Type", "text/html; charset=utf-8")
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        self.wfile.write(body)
                        return
            super().do_GET()

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        port = server.server_port
        try:
            yield f"http://{VISUALIZER_HOST}:{port}{MOUNT}", f"http://{BLOG_HOST}:{port}/"
        finally:
            server.shutdown()
            thread.join(timeout=5)
            assert not thread.is_alive(), "temporary static HTTP server did not stop"


def installed_chromium():
    """Find an already-installed browser when Playwright's pinned build is absent."""
    cache = os.environ.get("PLAYWRIGHT_BROWSERS_PATH")
    if cache and cache != "0":
        directory = Path(cache)
    elif os.name == "nt" and os.environ.get("LOCALAPPDATA"):
        directory = Path(os.environ["LOCALAPPDATA"]) / "ms-playwright"
    elif sys.platform == "darwin":
        directory = Path.home() / "Library" / "Caches" / "ms-playwright"
    else:
        directory = Path(os.environ.get("XDG_CACHE_HOME", Path.home() / ".cache")) / "ms-playwright"
    for build in sorted(directory.glob("chromium_headless_shell-*"), reverse=True):
        for executable in ("chrome-headless-shell.exe", "chrome-headless-shell"):
            matches = list(build.rglob(executable))
            if matches:
                return matches[0]
    return None


def monitor(page, *allowed_origins):
    errors = []

    def message(entry):
        if entry.type == "error" or re.search(r"\bCORS\b|access-control-allow|cross-origin request", entry.text, re.I):
            errors.append(f"console {entry.type}: {entry.text}")

    page.on("console", message)
    page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
    page.on("requestfailed", lambda request: errors.append(f"{request.url}: {request.failure}"))
    page.on("request", lambda request: errors.append(f"network request: {request.url}")
            if request.url.startswith(("http://", "https://")) and
            not any(request.url.startswith(origin.rstrip("/") + "/") for origin in allowed_origins) else None)
    page.on("response", lambda response: errors.append(f"HTTP {response.status}: {response.url}")
            if response.status >= 400 else None)
    return errors



async def read_step(page):
    return tuple(map(int, (await page.locator("#step-count").inner_text()).split("/")))


async def seek(page, position):
    await page.locator("#progress").evaluate("""(element, position) => {
      element.value = position - 1;
      element.dispatchEvent(new Event('input', {bubbles:true}));
    }""", position)
    assert (await read_step(page))[0] == position


async def settle(page):
    await page.wait_for_timeout(520)


async def layout(page, embed=False, index=False):
    result = await page.evaluate("""({embed,index}) => {
      const outside = rect => !rect || rect.width < 1 || rect.height < 1 || rect.left < -1 ||
        rect.right > innerWidth + 1 || rect.top < -1 || (!index && rect.bottom > innerHeight + 1);
      const hasLegend = !index && document.body.dataset.module !== '01-build';
      const selectors = index ? ['#theme-toggle','.gallery'] :
        ['.stage','canvas','.formula','.transport',embed ? '.embed-bar' : '.top'];
      let galleryAligned = true;
      if (index) {
        const toggle = document.querySelector('#theme-toggle')?.getBoundingClientRect();
        const grid = document.querySelector('.gallery')?.getBoundingClientRect();
        galleryAligned = !!(toggle && grid && !document.querySelector('.gallery-header, h1') &&
          Math.abs(toggle.right - grid.right) < 1 && toggle.top <= 16 &&
          toggle.bottom <= grid.top && grid.top - toggle.bottom <= 12);
      }
      if (hasLegend) selectors.push('.legend');
      const legend = document.querySelector('.legend');
      const legendBox = legend?.getBoundingClientRect();
      const overlaps = (a,b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const obstacles = ['.stage','.embed-bar','.views','.formula','.transport','#custom'];
      const legendOverlaps = legendBox ? obstacles.filter(selector => [...document.querySelectorAll(selector)]
        .some(element => overlaps(legendBox,element.getBoundingClientRect()))) : [];
      const stage = document.querySelector('.stage')?.getBoundingClientRect();
      const stageFillsLegendRow = index || (stage && (embed
        ? Math.abs(stage.bottom + 32 - document.querySelector('.transport').getBoundingClientRect().top) < 1
        : Math.abs(stage.top - document.querySelector('.top').getBoundingClientRect().bottom) < 1));
      const legendPlaced = hasLegend
        ? legendBox && stage && getComputedStyle(legend).visibility === 'visible' &&
          (embed ? legendBox.top >= stage.bottom : legendBox.bottom <= stage.top)
        : !legend && stageFillsLegendRow;
      const console = document.querySelector('#custom');
      const dock = console?.getBoundingClientRect();
      const shown = console && getComputedStyle(console).visibility === 'visible' && !outside(dock);
      const docked = embed || index ? !console : shown && (innerWidth > 760
        ? document.querySelector('.stage').getBoundingClientRect().right <= dock.left + 1
        : document.querySelector('.transport').getBoundingClientRect().bottom <= dock.top + 1);
      return {
        overflow:document.documentElement.scrollWidth > innerWidth ||
          (!index && document.documentElement.scrollHeight > innerHeight),
        outside:selectors.filter(s => outside(document.querySelector(s)?.getBoundingClientRect())),
        docked,galleryAligned,
        legendPlaced,legendOverlaps,
        media:document.querySelectorAll('video,svg:not(#theme-toggle svg)').length,
        toggle:document.querySelectorAll('#theme-toggle svg').length,
        canvas:document.querySelectorAll('canvas').length,
        backing:index || [...document.querySelectorAll('canvas')].every(c =>
          c.width === Math.round(c.clientWidth*devicePixelRatio) && c.height === Math.round(c.clientHeight*devicePixelRatio)),
        base:getComputedStyle(document.body).backgroundColor,
      };
    }""", {"embed": embed, "index": index})
    assert not result["overflow"] and not result["outside"] and result["docked"] and result["galleryAligned"], result
    assert result["legendPlaced"] and not result["legendOverlaps"], result
    assert result["toggle"] == 1 and result["media"] == 0 and result["canvas"] == (0 if index else 1) and result["backing"], result
    return result["base"]


async def sample_frames(page):
    result = await page.locator("canvas").evaluate("""async canvas => {
      const probe = document.createElement('canvas');
      probe.width = 256; probe.height = 144;
      const ctx = probe.getContext('2d',{willReadFrequently:true});
      const firstSize = [canvas.width, canvas.height];
      const bg = [1,3,5].map(i => parseInt(VizThemes.colors.base.slice(i,i+2),16));
      let resizes = 0;
      const observer = new MutationObserver(records => { resizes += records.length; });
      observer.observe(canvas,{attributes:true,attributeFilter:['width','height']});
      const frames = [];
      const collect = async (label,milliseconds) => {
        const start = performance.now();
        await new Promise(resolve => {
          const sample = time => {
            ctx.drawImage(canvas,0,0,probe.width,probe.height);
            const {data} = ctx.getImageData(0,0,probe.width,probe.height);
            let ink=0, energy=0, sum=0, hash=0;
            for (let i=0;i<data.length;i+=4) {
              const delta = Math.max(Math.abs(bg[0]-data[i]),Math.abs(bg[1]-data[i+1]),Math.abs(bg[2]-data[i+2]));
              if (delta > 20) { ink++; energy += delta; }
              sum += data[i]+data[i+1]+data[i+2];
              hash = Math.imul(hash,31)+data[i]*3+data[i+1]*5+data[i+2]*7|0;
            }
            frames.push({label,ink,energy,mean:sum/(data.length*.75),hash,
              step:Number(document.querySelector('#progress').value)});
            if (time-start < milliseconds) requestAnimationFrame(sample); else resolve();
          };
          requestAnimationFrame(sample);
        });
      };
      await collect('baseline',40);
      document.querySelector('#next').click();
      await collect('step',520);
      const speed = document.querySelector('#speed');
      speed.value = '2';
      speed.dispatchEvent(new Event('change',{bubbles:true}));
      document.querySelector('#play').click();
      await collect('auto',945);
      if (document.querySelector('#play').getAttribute('aria-pressed') === 'true') document.querySelector('#play').click();
      observer.disconnect();
      return {frames,resizes,firstSize,lastSize:[canvas.width,canvas.height]};
    }""")
    assert result["resizes"] == 0 and result["firstSize"] == result["lastSize"], result
    frames = result["frames"]
    baseline = frames[0]
    min_ink = min(f["ink"] for f in frames)
    min_energy = min(f["energy"] for f in frames)
    min_mean = min(f["mean"] for f in frames)
    step_hashes = len({f["hash"] for f in frames if f["label"] == "step"})
    auto_hashes = len({f["hash"] for f in frames if f["label"] == "auto"})
    auto_steps = sorted({f["step"] for f in frames if f["label"] == "auto"})
    assert baseline["ink"] >= 18, baseline
    assert len(frames) >= 24 and min_ink >= max(12,baseline["ink"]*.52), (len(frames),min_ink,baseline)
    assert min_energy >= baseline["energy"]*.46, (min_energy,baseline)
    assert step_hashes >= 3, ("manual advance visual samples",step_hashes)
    assert len(auto_steps) >= 2 and auto_hashes >= 3, ("autoplay visual samples",auto_steps,auto_hashes)
    return {
        "animationFrames": len(frames), "backingResizes": result["resizes"],
        "minInkPixels": min_ink,
        "minRelativeInk": round(min_ink/baseline["ink"],3),
        "minMeanRgb": round(min_mean,3),
    }


async def animation_trajectories(page, module):
    return await page.evaluate("""id => {
      const samples = [.1,.25,.4,.55,.7,.85];
      const {requestAnimationFrame:request,cancelAnimationFrame:cancel} = window;
      const now = performance.now, attach = VizCanvas.attach;
      let clock = now.call(performance), serial = 0, painted;
      const pending = new Map();
      const probe = document.createElement('canvas');
      probe.style.cssText = 'position:fixed;left:-1000px;top:0;width:960px;height:530px';
      document.body.append(probe);
      const assert = (condition,message) => { if (!condition) throw Error(id+': '+message); };
      const near = (a,b) => Math.abs(a-b) < .0001;
      const persistent = id === '06-persistent-3d';
      const stats = {samples,flows:[],interruptions:0,checks:[]};
      try {
        window.requestAnimationFrame = callback => { pending.set(++serial,callback); return serial; };
        window.cancelAnimationFrame = handle => pending.delete(handle);
        performance.now = () => clock;
        VizCanvas.attach = (canvas,renderer) => attach(canvas,{...renderer,paint(ctx,marks,step,w,h) {
          const dots = [], guides = [];
          const {arc,fill,beginPath,stroke} = ctx;
          let dot;
          ctx.beginPath = function() { dot = undefined; beginPath.call(this); };
          ctx.arc = function(x,y,r,...rest) {
            if (r === (persistent ? 2.5 : 2.6)) dot = {x,y};
            arc.call(this,x,y,r,...rest);
          };
          ctx.fill = function(...args) {
            if (dot) dots.push({...dot,color:this.fillStyle});
            fill.apply(this,args);
          };
          ctx.stroke = function(...args) {
            if (this.getLineDash().join() === '2,4') guides.push(this.globalAlpha);
            stroke.apply(this,args);
          };
          try { renderer.paint(ctx,marks,step,w,h); }
          finally { Object.assign(ctx,{arc,fill,beginPath,stroke}); }
          painted = {marks:new Map(marks.map(mark=>[mark.id,mark])),dots,guides};
        }});
        const player = persistent ? PersistentCanvas.attach(probe,()=>{}) : VizDiagram.attach(probe,id);
        const presets = VizModel.modules[id].presets;
        const trace = (preset,ops=presets[preset].ops) => VizModel.trace(id,presets[preset].input,ops);
        const bake = steps => player.bake(steps);
        function begin(frames,from,to) {
          clock += 500;
          player.load(frames,from);
          player.show(to,1);
          return clock;
        }
        function drawAt(start,t) {
          let low = 0, high = 1;
          for (let i=0;i<30;i++) {
            const u = (low+high)/2;
            if (u*u*(3-2*u) < t) low = u;
            else high = u;
          }
          clock = start+280*(low+high)/2;
          const callbacks = [...pending.values()];
          pending.clear();
          callbacks.forEach(callback=>callback(clock));
          return painted;
        }
        const cases = {
          '01-build':[[0,'pushup']], '02-point-ops':[[0,'pushup']],
          '04-lazy-range':[[0,'pushdown'],[2,'pushup']], '05-dynamic-sparse':[[0,'pushup'],[2,'pushup']],
          '06-persistent-3d':[[0,'pushup'],[1,'pushup']],
        };
        for (const [preset,kind] of cases[id] ?? []) {
          const steps = trace(preset), frames = bake(steps);
          const to = steps.findIndex(step => step.event === kind || step.title?.includes(kind) ||
            (id === '05-dynamic-sparse' && step.title === '回溯更新区间和'));
          const expected = frames[to]?.marks.filter(mark=>mark.flow) ?? [];
          assert(to>0 && expected.length>0,'missing '+kind+' fixture');
          for (const from of [...new Set([to-1,0])]) {
            const start = begin(frames,from,to);
            const runs = samples.map(t=>drawAt(start,t).dots);
            assert(runs.every(dots=>dots.length===expected.length),'missing '+kind+' dots');
            for (let j=0;j<expected.length;j++) {
              const yy = runs.map(dots=>dots[j].y);
              assert(yy.slice(1).every((y,i)=>kind==='pushup' ? y<yy[i] : y>yy[i]),kind+' reverses: '+yy);
            }
            if (!persistent) {
              const color = VizThemes.colors[kind==='pushup'?'green':'peach'].toLowerCase();
              assert(runs.every(dots=>dots.every(dot=>dot.color===color)),kind+' color changes mid-flight');
            }
            const interrupted = clock;
            player.show(from,1);
            for (const t of samples) {
              const result = drawAt(interrupted,t);
              assert(!result.dots.length && [...result.marks.values()].every(mark=>!(mark.flow>0)),
                     'interrupted '+kind+' leaves a ghost');
            }
            stats.interruptions++;
          }
          stats.flows.push({preset,kind,edges:expected.length});
        }
        if (id === '03-range-query') {
          const steps = trace(2), frames = bake(steps);
          assert(frames.every(({marks,byId})=>byId.get('main/n1').x===480 &&
            byId.get('ruler').x1===64 && byId.get('ruler').x2===896 &&
            marks.every(({id})=>id==='ruler' || ['main/','ruler/','target/'].some(prefix=>id.startsWith(prefix)))),
            'range-query tree is not centered or still has a visit panel');
          const to = steps.findIndex(step=>step.op && step.op!==steps[1].op);
          const a = frames[1].byId.get('main/n1').slice, b = frames[to].byId.get('main/n1').slice;
          const start = begin(frames,1,to);
          for (const t of samples) {
            const {slice} = drawAt(start,t).marks.get('main/n1');
            assert(near(slice.x1,a.x1+(b.x1-a.x1)*t) && near(slice.x2,a.x2+(b.x2-a.x2)*t),
                   'range slice jumps');
          }
          stats.checks.push('range slice interpolation');
        }
        if (id === '04-lazy-range') {
          const steps = trace(0), frames = bake(steps);
          const to = steps.findIndex(step=>step.title.startsWith('pushdown'));
          const edge = frames[to].marks.find(mark=>mark.flow && frames[to-1].byId.get(mark.id)?.dash && !mark.dash);
          assert(edge,'missing dashed-to-solid fixture');
          const start = begin(frames,to-1,to);
          assert(samples.every(t=>near(drawAt(start,t).marks.get(edge.id).dashGap,5*(1-t))),
                 'lazy edge dash gap jumps');
          const interrupted = clock, gap = painted.marks.get(edge.id).dashGap;
          player.show(to-1,1);
          assert(samples.every(t=>near(drawAt(interrupted,t).marks.get(edge.id).dashGap,gap+(5-gap)*t)),
                 'lazy edge dash gap jumps when interrupted');
          stats.checks.push('lazy dash transition and interruption');
        }
        if (persistent) {
          const steps = trace(0,presets[0].ops.replace('Q 2 4 1 2','Q 3 4 3 4')), frames = bake(steps);
          const to = steps.findIndex(step=>step.event==='query-same');
          const start = begin(frames,to-1,to);
          for (const t of samples) {
            const result = drawAt(start,t);
            for (const key of ['ptr/rt1','ptr/rt2']) {
              const a = frames[to-1].byId.get(key), b = frames[to].byId.get(key), cursor = result.marks.get(key);
              assert(['x','y','z','r'].every(axis=>near(cursor[axis],a[axis]+(b[axis]-a[axis])*t)),key+' jumps');
            }
            assert(result.guides.length===1,'pointer guide vanishes before the cursors meet');
          }
          const root = steps.findIndex(step=>step.event==='root' && step.roots.length===3);
          const previous = frames[root-1].byId.get('1:1'), next = frames[root].byId.get('1:1');
          assert(previous?.r===11 && next?.r===8.5,'missing layer-size fixture');
          const advance = begin(frames,root-1,root);
          assert(samples.every(t=>near(drawAt(advance,t).marks.get('1:1').r,11-2.5*t)),
                 'previous version node size jumps');
          stats.checks.push('persistent pointer guide, 3D interpolation, and layer sizing');
        }
        if (id === '07-permanent-tag') {
          const frames = bake(trace(0));
          assert(frames.every(({marks,byId})=>byId.get('main/n1').x===480 &&
            marks.every(mark=>mark.id.startsWith('main/'))),'permanent-tag tree is not centered or still has an interval panel');
          const a = frames[0].byId.get('main/n1'), b = frames[1].byId.get('main/n1');
          assert(a.stroke!==b.stroke,'missing permanent-tag highlight fixture');
          const start = begin(frames,0,1);
          for (const t of samples) {
            const node = drawAt(start,t).marks.get(b.id), color = node.stroke;
            assert(node.x===b.x && node.y===b.y && node.r===b.r &&
              Array.isArray(color) && color[0]===a.stroke && color[1]===b.stroke && near(color[2],t),
              'permanent-tag highlight jumps at '+t);
          }
          stats.checks.push('permanent-tag node highlight interpolation');
        }
        if (id === '08-tree-of-trees' || id === '09-lichao') {
          const frames = bake(trace(0));
          const select = id==='08-tree-of-trees' ? mark=>mark.id.startsWith('matrix/f') : mark=>mark.id.startsWith('fn/');
          const to = frames.findIndex(frame=>frame.marks.some(select));
          const mark = frames[to].marks.find(select);
          const start = begin(frames,to-1,to);
          const points = samples.map(t=>drawAt(start,t).marks.get(mark.id));
          if (id==='09-lichao') {
            assert(points.every((p,i)=>near(p.progress,samples[i])),'Li Chao segment reveal jumps');
            const interrupted = clock, progress = points.at(-1).progress;
            player.show(to-1,1);
            for (const t of samples) {
              const fading = drawAt(interrupted,t).marks.get(mark.id);
              assert(near(fading.progress,progress) && near(fading.alpha,1-t),'Li Chao removal jumps');
            }
            const changed = (frame,i) => i && frame.marks.find(m=>m.id.startsWith('fn/') &&
              m.type==='line' && frames[i-1].byId.has(m.id) && m.stroke!==frames[i-1].byId.get(m.id).stroke);
            const swap = frames.findIndex(changed);
            assert(swap>0,'missing Li Chao role swap fixture');
            const b = changed(frames[swap],swap), a = frames[swap-1].byId.get(b.id);
            const swapStart = begin(frames,swap-1,swap);
            for (const t of samples) {
              const line = drawAt(swapStart,t).marks.get(b.id);
              const samePosition = ['x1','x2','y1','y2'].every(axis=>near(line[axis],b[axis]));
              const color = line.stroke;
              assert(samePosition && Array.isArray(color) && color[0]===a.stroke && color[1]===b.stroke && near(color[2],t),
                     'Li Chao role swap jumps at '+t);
            }
          } else {
            assert(points.every((p,i)=>near(p.alpha,(mark.alpha ?? 1)*samples[i])),'new marker flashes');
          }
          stats.checks.push(id==='08-tree-of-trees'?'matrix highlight opacity':'Li Chao segment creation, role swap and interruption');
        }
        return stats;
      } finally {
        VizCanvas.attach = attach;
        performance.now = now;
        window.requestAnimationFrame = request;
        window.cancelAnimationFrame = cancel;
        probe.remove();
      }
    }""", module)


async def atomic(page):
    stats = await page.evaluate("""() => {
      const id = '06-persistent-3d';
      const [first,wide] = VizModel.modules[id].presets;
      const {input,ops} = first;
      const steps = VizModel.trace(id,input,ops);
      const key = node => node && node.v+':'+node.h;
      const map = step => {
        const ns = new Map(), es = new Set();
        const visit = node => {
          const id = node.version+':'+node.h;
          if (ns.has(id)) return;
          ns.set(id,node.sum);
          for (const child of [node.left,node.right]) if (child) {
            es.add(id+'>'+child.version+':'+child.h); visit(child);
          }
        };
        step.roots.forEach(visit); return [ns,es];
      };
      const adds = steps.filter(s => s.op.startsWith('ADD '));
      const addTargets = adds.map(step => {
        const target = step.newNode ?? step.pulseNode ?? step.newEdge.from;
        const want = step.roots[step.pair[0]];
        const old = [...target.h.toString(2).slice(1)].reduce((node,side) => side === '0' ? node.left : node.right,want);
        return key(step.rt2) === key(target) && key(step.rt1) === old.version+':'+old.h;
      });
      const querySteps = steps.filter(s => s.event.startsWith('query'));
      const shared = VizModel.trace(id,input,ops.replace('Q 2 4 1 2','Q 3 4 3 4'))
        .filter(s => s.event.startsWith('query'));
      const wideAdds = VizModel.trace(id,wide.input,wide.ops).filter(s => s.op.startsWith('ADD '));
      return {base:map(steps[0])[0].size,basePointers:[steps[0].rt1,steps[0].rt2],
        count:steps.length,result:steps.at(-1).result,addTargets,
        pair:steps.at(-1).pair,hits:steps.at(-1).hits,
        changes:adds.map((s,i) => {
          const [a,b] = map(steps[i]), [c,d] = map(s);
          const changed = [...a.keys()].filter(id => a.get(id) !== c.get(id));
          return [s.event,c.size-a.size,d.size-b.size,changed.length,s.newEdge?.shared ?? null,s.pushup?.length ?? 0];
        }),
        roots:adds.filter(s => s.event === 'pushup' && s.pulseNode.h === 1).map(s => s.roots.at(-1).sum),
        querySteps:querySteps.map(s => [s.event,key(s.rt1),key(s.rt2),s.hits.length]),
        shared:shared.map(s => [s.event,key(s.rt1),key(s.rt2),s.hits.length]),
        sharedResult:shared.at(-1)?.result,
        wideCounts:[...new Set(wideAdds.map(s => s.pair[1]))].map(v => wideAdds.filter(s => s.pair[1]===v).length),
        widePointers:wideAdds.every(s => s.rt1 && s.rt2 && s.rt1.h===s.rt2.h),
      };
    }""")
    expected = [
        ["root",1,0,0,None,0], ["reuse",0,1,0,True,0], ["link",1,1,0,False,0],
        ["reuse",0,1,0,True,0], ["link",1,1,0,False,0], ["leaf",0,0,1,None,0],
        ["pushup",0,0,1,None,2], ["pushup",0,0,1,None,2],
    ]
    assert stats["changes"] == expected * 4 and stats["roots"] == [3,8,10,14], stats
    assert stats["count"] == 36 and stats["base"] == 7 and stats["basePointers"] == [None,None]
    assert stats["addTargets"] == [True]*32 and stats["wideCounts"] == [11]*3 and stats["widePointers"]
    assert stats["result"] == 6
    assert stats["pair"] == [1,4] and len(stats["hits"]) == 2
    assert stats["querySteps"] == [
        ["query-visit","1:1","4:1",0], ["query-hit","1:2","4:2",2], ["query","1:1","4:1",2],
    ], stats
    assert stats["shared"] == [
        ["query-visit","2:1","4:1",0], ["query-same","2:3","2:3",0], ["query","2:1","4:1",0],
    ] and stats["sharedResult"] == 0, stats
    return stats["count"]


async def camera(page):
    canvas = page.locator("canvas")
    await page.locator("#view-top").click()
    await expect(page.locator("#view-top")).to_have_attribute("aria-pressed","true")
    await page.locator("#view-front").click()
    await expect(page.locator("#view-front")).to_have_attribute("aria-pressed","true")
    await page.locator("#view-3d").click()
    await settle(page)
    bounds = await canvas.bounding_box()
    yaw = float(await canvas.get_attribute("data-yaw"))
    x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x + 84,y - 27,steps=8)
    await page.mouse.up()
    await page.wait_for_function("yaw => Math.abs(+document.querySelector('canvas').dataset.yaw - yaw) > .15",arg=yaw)
    await page.mouse.wheel(0,-140)
    await page.wait_for_function("() => +document.querySelector('canvas').dataset.zoom > 1.04")
    await page.locator("#view-3d").click()
    await seek(page,34)
    await settle(page)
    labels = sorted(json.loads(await canvas.get_attribute("data-labels")),key=lambda x:x["y"])
    assert len(labels) == 5 and all(a["y"]+a["h"] <= b["y"] for a,b in zip(labels,labels[1:]))
    await page.locator("#older").select_option("0")
    await expect(page.locator("#diff")).to_contain_text("9 − 0 = 9")


async def verify_index(page, base, errors, screenshot):
    await page.goto(base+"index.html")
    assert await layout(page,index=True) == "rgb(239, 241, 245)"
    links = await page.locator(".gallery-card").evaluate_all("""links => links.map(a => {
      const img = a.querySelector('img'), bar = a.querySelector('.card-title');
      return [a.getAttribute('href'),bar.firstChild.textContent,img.getAttribute('src'),
        img.naturalWidth,img.naturalHeight,Math.abs(img.clientWidth/img.clientHeight-16/9)];
    })""")
    assert len(links) == 9
    for entry,module,title in zip(links,CASES,TITLES,strict=True):
        assert entry[:5] == [f"./{module}.html?theme=latte",title,f"./screenshots/{module}.png",1280,720],entry
        assert entry[5] < .02,entry
    grid = await page.locator(".gallery-card").evaluate_all("""cards => {
      const boxes = cards.map(card => card.getBoundingClientRect());
      return [new Set(boxes.map(b => b.x)).size,new Set(boxes.map(b => b.y)).size,
        Math.max(...boxes.map(b => b.bottom)) <= innerHeight];
    }""")
    assert grid == [3,3,True], grid
    if screenshot:
        await page.screenshot(path=SHOTS/"index.png",scale="css")
    assert not errors, errors
    return {"page":"index","links":len(links)}


async def verify_module(page,base,module,errors,screenshot):
    url = f"{base}{module}.html"
    picture, input_value, commands, expected = CASES[module]
    await page.goto(f"{url}?preset=0&step={picture}")
    assert await layout(page) == "rgb(239, 241, 245)"
    assert await page.locator("#custom").is_visible()
    assert await page.locator("#input-toggle, #input-close").count() == 0
    assert await page.locator("#apply").count() == 0
    assert await page.locator("#copy-embed").count() == 0
    assert await page.locator("#copy-panel").count() == 0
    assert await page.title() == await page.locator(".top h1").inner_text() == CHAPTER_TITLES[module]
    assert (await read_step(page))[0] == picture
    if commands:
        assert (await page.locator("#syntax").inner_text()).startswith("格式：")
        buttons = await page.locator("#quick button").evaluate_all("""buttons => buttons.map(button => {
          const style = getComputedStyle(button);
          return [button.textContent,parseFloat(style.borderTopWidth),style.borderTopStyle];
        })""")
        assert buttons and all(label.startswith("增加") and width > 0 and style != "none"
                               for label,width,style in buttons), buttons
    if screenshot:
        await page.screenshot(path=SHOTS/f"{module}.png",scale="css")
    if module == "08-tree-of-trees":
        canvas = page.locator("canvas")
        rect = await canvas.bounding_box()
        scale = min(rect["width"]/960,rect["height"]/500)*.98
        pos = {"x": (rect["width"]-960*scale)/2+394.5*scale,
               "y": (rect["height"]-500*scale)/2+265*scale}
        await canvas.click(position=pos)
        assert await page.locator("#outer-node").input_value() == "2"
        await page.locator("#outer-node").select_option("auto")
    preset = page.locator("#preset")
    for i in (1,2,0):
        await preset.select_option(str(i))
        step,total = await read_step(page)
        assert step == 1 and total >= 3, (i,step,total)
    timing = await page.locator("canvas").evaluate("""c => ({
      preset0TraceMs: +c.dataset.traceMs, preset0BakeMs: +c.dataset.bakeMs + +c.dataset.keyframesMs
    })""")
    await page.keyboard.press("Tab")
    await page.locator("body").click(position={"x":2,"y":65})
    await page.keyboard.press("ArrowRight")
    assert (await read_step(page))[0] == 2
    await page.keyboard.press("ArrowLeft")
    assert (await read_step(page))[0] == 1
    await page.locator("#next").click()
    await page.locator("#prev").click()
    assert (await read_step(page))[0] == 1

    flicker_start = {"01-build":4,"03-range-query":5,"04-lazy-range":5,"07-permanent-tag":4,"09-lichao":2}.get(module,min(picture,8))
    if module == "06-persistent-3d": flicker_start = 26
    await seek(page,flicker_start)
    await settle(page)
    frames = await sample_frames(page)
    trajectories = await animation_trajectories(page,module)
    atom_count = None
    if module == "06-persistent-3d":
        atom_count = await atomic(page)
        await camera(page)
    await page.locator("#reset").click()
    assert (await read_step(page))[0] == 1
    await page.locator("#initial").fill("invalid")
    status = page.locator("#status")
    assert await status.is_visible() and (await status.inner_text()).startswith("操作不合法：" if commands else "输入不合法：")
    await expect(page.locator("#initial")).to_have_attribute("aria-invalid","true")
    assert await page.locator("#custom").is_visible() and (await read_step(page))[0] == 1
    await page.locator("#initial").fill(input_value)
    if commands:
        before = await page.locator("#operations").input_value()
        await page.locator("#quick button").first.click()
        assert (await page.locator("#operations").input_value()).startswith(before.rstrip()+"\n")
        await page.locator("#operations").fill("BAD 1")
        assert (await status.inner_text()).startswith("操作不合法：")
        await expect(page.locator("#operations")).to_have_attribute("aria-invalid","true")
        await page.locator("#operations").fill(commands)
    assert await page.locator("#custom").is_visible() and await status.is_hidden() and not await status.inner_text()
    assert await page.locator("#input-form [aria-invalid]").count() == 0
    assert await preset.input_value() == "custom"
    assert (await read_step(page))[0] == 1
    await expect(page.locator("#output-empty")).to_be_visible()
    assert await page.locator("#console-output .output-row:not([hidden])").count() == 0
    assert await page.evaluate("""({input,ops,module}) => VizModel.trace(module,input,ops).at(-1).result""",
                               {"input": input_value,"ops": commands,"module": module}) == expected
    total = (await read_step(page))[1]
    await seek(page,total)
    formula = await page.locator("#step-formula").inner_text()
    assert re.search(rf"=\s*{expected}$",formula), formula
    output = page.locator("#console-output .output-row:not([hidden])")
    await expect(output.last.locator("span").last).to_have_text(str(expected))
    await expect(output.last).to_have_attribute("aria-current","step")
    if await output.count() > 1:
        await output.first.click()
        assert (await read_step(page))[0] < total
        await expect(output.first).to_have_attribute("aria-current","step")
        assert await output.count() == 1
        await seek(page,total)
    await page.locator("#initial").fill(f"  {input_value}  ")
    if commands:
        await page.locator("#operations").fill("\n" + commands.replace(" ","  ") + "\n")
    assert (await read_step(page)) == (total,total)
    await expect(output.last.locator("span").last).to_have_text(str(expected))
    assert not errors, errors
    return {"page":module,**{key:round(value,2) for key,value in timing.items()},
            "atomicSteps":atom_count,"trajectories":trajectories,**frames}


async def verify_embed(page,base,module,errors):
    custom = {"embed":1,"preset":1,"step":2,"theme":"frappe"}
    if module == "07-permanent-tag":
        custom |= {"mode":"full","input":"8","ops":"RANGE 1 8 3\nQ 2 6"}
    await page.goto(f"{base}{module}.html?{urlencode(custom)}")
    await layout(page,embed=True)
    assert await page.locator("html").get_attribute("data-theme") == "frappe"
    assert await page.title() == await page.locator(".embed-bar h1").inner_text() == CHAPTER_TITLES[module]
    await toggle_to(page,"latte")
    await toggle_to(page,"frappe")
    assert (await read_step(page))[0] == 2 and await page.locator(".top").count() == 0
    await page.locator("#next").click()
    assert (await read_step(page))[0] == 3
    full = await page.locator("#embed-full").get_attribute("href")
    params = parse_qs(urlsplit(full).query)
    assert "embed" not in params and params["step"] == ["3"] and params["theme"] == ["frappe"]
    if module == "07-permanent-tag":
        assert params["input"] == ["full 8"] and params["mode"] == ["full"]
        assert params["ops"] == [custom["ops"]]
    assert not errors, errors
    return {"page":module,"viewport":"860x620"}


async def verify_blog(page,blog,pages_base,module,theme,errors):
    await page.goto(f"{blog}article/{module}/")
    iframe = page.locator("iframe")
    assert await iframe.evaluate("f => [f.clientWidth,f.clientHeight]") == [860,620]
    await expect(page.locator("body")).to_have_attribute("data-reported-height","620")
    child = next(frame for frame in page.frames if frame.url.startswith(pages_base))
    await layout(child,embed=True)
    step = CASES[module][0]
    assert await child.locator("html").get_attribute("data-theme") == theme
    assert (await read_step(child))[0] == step
    await child.locator("#next").click()
    assert (await read_step(child))[0] == step+1
    assert not errors,errors
    return module


def verify_files():
    repo = ROOT.parent
    assert not (repo/"manim_scenes").exists()
    assert not any((ROOT/edition).exists() for edition in ("editorial","manim"))
    assert {path.stem for path in ROOT.glob("*.html")} == {"index",*CASES}
    assert not [path for path in ROOT.rglob("*") if path.suffix.lower() == ".mp4"]
    assert not list((ROOT/"assets").glob("manim-player.*"))
    protected = ["lesson.md","Segment_Tree.cpp","Persistent_Segment_Tree.cpp","README.md",
                 "DM_20261207172212_001.webp","image-1.png","image-2.png","image.png",".github/workflows/deploy-visualizers.yml"]
    for filename in protected:
        head = subprocess.check_output(["git","rev-parse",f"HEAD:{filename}"],cwd=repo)
        worktree = subprocess.check_output(["git","hash-object",f"--path={filename}",filename],cwd=repo)
        assert worktree == head, f"{filename} differs from HEAD"
    summary = (repo/"CORRECTIONS_SUMMARY.md").read_text(encoding="utf-8")
    original = subprocess.check_output(["git","show","HEAD:CORRECTIONS_SUMMARY.md"],cwd=repo).decode("utf-8")
    assert summary.split("## 3.",1)[0] == original.split("## 3.",1)[0]
    entries = re.findall(r"\]\((visualizers/screenshots/[^)]+)\)\]\((visualizers/[^)]+\.html)\)",summary)
    assert len(set(entries)) == 9 and all((repo/img).is_file() and (repo/url).is_file() for img,url in entries)
    assert re.findall(r"\[!\[([^\]]+)\]\(visualizers/screenshots/",summary) == list(TITLES)
    return {"protectedFiles":len(protected),"markdownScreenshotLinks":len(entries),"mp4Files":0}


def rgb(hex_color):
    return [int(hex_color[i:i+2],16) for i in (1,3,5)]


async def toggle_to(page,name):
    button = page.locator("#theme-toggle")
    label = "切换到暗色" if name == "frappe" else "切换到亮色"
    await expect(button).to_have_attribute("title",label)
    await expect(button).to_have_attribute("aria-label",label)
    await button.click()
    await expect(page.locator("html")).to_have_attribute("data-theme",name)
    active = ".sun-icon" if name == "frappe" else ".moon-icon"
    hidden = ".moon-icon" if name == "frappe" else ".sun-icon"
    await expect(button.locator(active)).to_have_css("opacity","1")
    await expect(button.locator(hidden)).to_have_css("opacity","0")


async def verify_themes(page,base,route,errors):
    is_index = route == "index.html"
    step = "" if is_index else f"?step={CASES[Path(route).stem][0]}"
    await page.goto(base+route+step)
    results = []
    for name in ("frappe","latte"):
        base_hex = THEMES[name]
        button = page.locator("#theme-toggle")
        if is_index:
            await toggle_to(page,name)
        else:
            samples = await button.evaluate("""async button => {
              const canvas = document.querySelector('canvas');
              const probe = document.createElement('canvas');
              probe.width = 160; probe.height = 90;
              const ctx = probe.getContext('2d',{willReadFrequently:true});
              const first = {bake:canvas.dataset.bakeMs,keys:canvas.dataset.keyframesMs,step:document.querySelector('#progress').value};
              const dimensions = [canvas.width,canvas.height];
              const frames = [];
              const observe = () => {
                ctx.drawImage(canvas,0,0,probe.width,probe.height);
                const {data} = ctx.getImageData(0,0,probe.width,probe.height);
                const [r,g,b] = data;
                let ink=0,hash=0;
                for (let i=0;i<data.length;i+=4) {
                  if (Math.max(Math.abs(data[i]-r),Math.abs(data[i+1]-g),Math.abs(data[i+2]-b))>21) ink++;
                  hash = Math.imul(hash,31)+data[i]*3+data[i+1]*5+data[i+2]*7|0;
                }
                frames.push({bg:[r,g,b],ink,hash,theme:document.documentElement.dataset.theme});
              };
              observe();
              button.click();
              observe();
              for (let i=0;i<8;i++) await new Promise(resolve => requestAnimationFrame(() => { observe(); resolve(); }));
              return {frames,dimensions,after:[canvas.width,canvas.height],
                same:first.bake===canvas.dataset.bakeMs && first.keys===canvas.dataset.keyframesMs &&
                     first.step===document.querySelector('#progress').value};
            }""")
            assert samples["dimensions"] == samples["after"] and samples["same"],samples
            assert all(frame["bg"] == rgb(base_hex) and frame["theme"] == name and frame["ink"] > 55
                       for frame in samples["frames"][1:]),samples
            assert samples["frames"][0]["theme"] != name and samples["frames"][0]["hash"] != samples["frames"][1]["hash"],samples
        await expect(page.locator("html")).to_have_attribute("data-theme",name)
        assert await page.evaluate("localStorage.getItem('segtree.theme')") == name
        assert await layout(page,index=is_index) == f"rgb({', '.join(map(str,rgb(base_hex)))})"
        contrast = await page.evaluate("""() => {
          const cs = getComputedStyle(document.documentElement);
          const lum = color => {
            const rgb = color.match(/[0-9a-f]{2}/gi).map(value=>parseInt(value,16)/255)
              .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
            return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
          };
          const a = lum(cs.getPropertyValue('--base'));
          return Math.min(...['ink','muted-ink','blue-ink','sapphire-ink','teal-ink'].map(key => {
            const b = lum(cs.getPropertyValue('--'+key));
            return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
          }));
        }""")
        assert contrast >= 4.5, (name,contrast)
        results.append({"theme":name,"minimumTextContrast":round(contrast,2),
                        "sampledSwitchFrames":0 if is_index else len(samples["frames"])-1})
    await toggle_to(page,"frappe")
    await page.reload()
    await expect(page.locator("html")).to_have_attribute("data-theme","frappe")
    for param,name in (("latte","latte"),("frappe","frappe"),("light","latte"),("dark","frappe")):
        await page.goto(base+route+(step+"&" if step else "?")+f"theme={param}")
        await expect(page.locator("html")).to_have_attribute("data-theme",name)
    assert await page.evaluate("localStorage.getItem('segtree.theme')") == "frappe"

    if is_index:
        await page.goto(base+route)
        await page.locator(".gallery-card").nth(5).click()
        await expect(page.locator("html")).to_have_attribute("data-theme","frappe")
        await page.locator(".back").click()
        await expect(page.locator("html")).to_have_attribute("data-theme","frappe")
        await page.goto(base+"06-persistent-3d.html")
        await expect(page.locator("html")).to_have_attribute("data-theme","frappe")
    assert not errors, errors
    return {"page":route,"themes":results}


async def frappe_shots(context,base,directory):
    directory.mkdir(parents=True,exist_ok=True)
    page = await context.new_page()
    output = []
    try:
        for module in ("index","06-persistent-3d"):
            step = "" if module == "index" else "&step=32"
            await page.goto(f"{base}{module}.html?theme=latte{step}")
            await toggle_to(page,"frappe")
            path = directory/f"{module}-frappe.png"
            await page.screenshot(path=path,scale="css")
            output.append(str(path))
    finally:
        await page.close()
    return output


async def verify(args):
    records = {"file":[],"http":[],"fileEmbeds":[],"httpEmbeds":[],"fileThemes":[],"httpThemes":[],"blogFrames":[]}
    failures, theme_shots = [], []
    flags = ["--proxy-server=direct://","--proxy-bypass-list=*",
             f"--host-resolver-rules=MAP {VISUALIZER_HOST} 127.0.0.1, MAP {BLOG_HOST} 127.0.0.1"]
    async with async_playwright() as playwright:
        executable = args.chromium
        if not executable and not Path(playwright.chromium.executable_path).is_file():
            executable = installed_chromium()
        browser = await playwright.chromium.launch(executable_path=executable,args=flags)
        version = browser.version
        with hosted_site() as (hosted,blog):
            async def check(context,key,name,operation,*origins):
                page = await context.new_page()
                errors = monitor(page,*origins)
                page.set_default_timeout(5500)
                try:
                    records[key].append(await operation(page,errors))
                    print(f"PASS {key}/{name}",flush=True)
                except Exception as error:
                    failures.append({"page":f"{key}/{name}","error":str(error)})
                    print(f"FAIL {key}/{name} {str(error)[:450]}",flush=True)
                finally:
                    await page.close()

            for protocol,base in (("file",ROOT.as_uri()+"/"),("http",hosted)):
                origin = hosted.split(MOUNT)[0] if protocol == "http" else ""
                context = await browser.new_context(viewport=VIEWPORT,device_scale_factor=2)
                gate = asyncio.Semaphore(3)

                async def check_module(module):
                    async with gate:
                        await check(context,protocol,module,
                                    lambda p,e: verify_module(p,base,module,e,protocol=="file"),origin)

                await asyncio.gather(*(check_module(module) for module in CASES))
                await check(context,protocol,"index",lambda p,e: verify_index(p,base,e,protocol=="file"),origin)
                await context.close()

                embed_context = await browser.new_context(viewport={"width":860,"height":620},device_scale_factor=2)

                async def check_embed(module):
                    async with gate:
                        await check(embed_context,protocol+"Embeds",module,lambda p,e: verify_embed(p,base,module,e),origin)

                await asyncio.gather(*(check_embed(module) for module in CASES))
                await embed_context.close()

                for route in ("index.html",*(f"{module}.html" for module in CASES)):
                    theme_context = await browser.new_context(viewport=VIEWPORT,device_scale_factor=2)
                    await check(theme_context,protocol+"Themes",route,lambda p,e: verify_themes(p,base,route,e),origin)
                    await theme_context.close()

            if args.final_shots:
                context = await browser.new_context(viewport=VIEWPORT,device_scale_factor=2)
                theme_shots = await frappe_shots(context,hosted,args.final_shots)
                await context.close()

            context = await browser.new_context(viewport=BLOG_VIEWPORT,device_scale_factor=2)
            for module,theme in zip(CASES,cycle(THEMES)):
                await check(context,"blogFrames",module,lambda p,e: verify_blog(p,blog,hosted,module,theme,e),
                            hosted.split(MOUNT)[0],blog.rstrip("/"))
            await context.close()

            narrow = await browser.new_context(viewport={"width":390,"height":700},device_scale_factor=2)
            for route in ("index.html",*(f"{module}.html" for module in CASES),"08-tree-of-trees.html?embed=1"):
                mobile = await narrow.new_page()
                try:
                    await mobile.goto(hosted+route)
                    await layout(mobile,embed="?embed=1" in route,index=route=="index.html")
                except Exception as error:
                    failures.append({"page":f"mobile/{route}","error":str(error)})
                await mobile.close()
            await narrow.close()
        await browser.close()

    assets = {}
    try:
        assets = verify_files()
        screenshots = sorted(path.name for path in SHOTS.glob("*.png"))
        assert set(screenshots) == {"index.png",*(f"{module}.png" for module in CASES)},screenshots
        for path in [*(SHOTS/name for name in screenshots),*(Path(path) for path in theme_shots)]:
            assert path.read_bytes()[16:24] == bytes.fromhex("00000500000002d0"),path
        assert all((SHOTS/"index.png").stat().st_mtime_ns >= (SHOTS/f"{module}.png").stat().st_mtime_ns for module in CASES)
        if args.final_shots:
            assert len(theme_shots) == 2
    except Exception as error:
        failures.append({"page":"repository","error":str(error)})

    report = {"chromium":version,"viewport":VIEWPORT,"deviceScaleFactor":2,"httpMount":MOUNT,
              "counts":{kind:len(data) for kind,data in records.items()},
              "pages":{kind:sorted(data,key=lambda item:item["page"]) if kind != "blogFrames" else data
                       for kind,data in records.items()},
              "sampledAnimationFrames":sum(entry.get("animationFrames",0) for key in ("file","http") for entry in records[key]),
              "sampledThemeSwitchFrames":sum(theme["sampledSwitchFrames"] for key in ("fileThemes","httpThemes")
                                            for entry in records[key] for theme in entry["themes"]),
              "themeScreenshots":theme_shots,"screenshots":sorted(path.name for path in SHOTS.glob("*.png")),
              "assets":assets,"failures":failures}
    if args.report:
        args.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    summary = {key:value for key,value in report.items() if key not in {"pages","failures"}}
    summary["failures"] = [{"page":f["page"],"error":f["error"][:400]} for f in failures]
    print(json.dumps(summary,ensure_ascii=True,indent=2),flush=True)
    return bool(failures)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium",type=Path,help="installed Chromium executable")
    parser.add_argument("--final-shots",type=Path,help="write the two Frappé screenshots to this directory")
    parser.add_argument("--report",type=Path,help="write the complete verification report as JSON")
    raise SystemExit(asyncio.run(verify(parser.parse_args())))
