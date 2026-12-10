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
BLOG_PAGES = (
    ("editorial", "06-persistent-3d", {"embed": 1, "step": 32}, "embed-06-editorial", "版本如何共享节点"),
    ("manim", "08-tree-of-trees", {"embed": 1, "step": 30}, "embed-08-manim", "二维更新如何进入两棵内层树"),
    ("editorial", "04-lazy-range", {"embed": 1, "preset": 0, "step": 9}, "embed-04-editorial", "什么时候下传懒标记"),
)
# Screenshot step, custom input, operations, expected final result.
CASES = {
    "00-intro": (8, "2, 4 -1, 3 6", "ADD 4 -2\nQ 2 5", 10),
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
                for version, module, params, name, title in BLOG_PAGES:
                    if route == f"/article/{name}/":
                        path = f"http://{VISUALIZER_HOST}:{self.server.server_port}{MOUNT}{version}/{module}.html"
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
      const outside = rect => rect.width < 1 || rect.height < 1 || rect.left < -1 ||
        rect.right > innerWidth + 1 || rect.top < -1 || (!index && rect.bottom > innerHeight + 1);
      const selectors = index ? ['.portal-heading','.module-list'] :
        ['.stage','canvas','.formula','.transport',embed ? '.embed-bar' : '.top'];
      return {
        overflow:document.documentElement.scrollWidth > innerWidth ||
          (!index && document.documentElement.scrollHeight > innerHeight),
        outside:selectors.filter(s => outside(document.querySelector(s).getBoundingClientRect())),
        media:document.querySelectorAll('video,svg').length,
        canvas:document.querySelectorAll('canvas').length,
        backing:index || [...document.querySelectorAll('canvas')].every(c =>
          c.width === Math.round(c.clientWidth*devicePixelRatio) && c.height === Math.round(c.clientHeight*devicePixelRatio)),
        base:getComputedStyle(document.body).backgroundColor,
      };
    }""", {"embed": embed, "index": index})
    assert not result["overflow"] and not result["outside"], result
    assert result["media"] == 0 and result["canvas"] == (0 if index else 1) and result["backing"], result
    return result["base"]


async def sample_frames(page, motion):
    result = await page.locator("canvas").evaluate("""async (canvas, motion) => {
      const probe = document.createElement('canvas');
      probe.width = 256; probe.height = 144;
      const ctx = probe.getContext('2d',{willReadFrequently:true});
      const firstSize = [canvas.width, canvas.height];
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
              const value = Math.max(data[i],data[i+1],data[i+2]);
              if (value > (motion ? 51 : 60)) { ink++; energy += value; }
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
    }""", motion)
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
    background_mean = (17+17+27)/3 if motion else (30+30+46)/3
    assert min_mean-background_mean >= (baseline["mean"]-background_mean)*.22, (min_mean,baseline)
    assert step_hashes >= 3, ("manual advance visual samples",step_hashes)
    assert len(auto_steps) >= 2 and auto_hashes >= 3, ("autoplay visual samples",auto_steps,auto_hashes)
    return {
        "animationFrames": len(frames), "backingResizes": result["resizes"],
        "minInkPixels": min_ink,
        "minRelativeInk": round(min_ink/baseline["ink"],3),
        "minMeanRgb": round(min_mean,3),
    }


async def atomic(page):
    stats = await page.evaluate("""() => {
      const id = '06-persistent-3d';
      const {input,ops} = VizModel.modules[id].presets[0];
      const steps = VizModel.trace(id,input,ops);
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
      return {base:map(steps[0])[0].size,count:steps.length,result:steps.at(-1).result,
        pair:steps.at(-1).pair,hits:steps.at(-1).hits,
        changes:steps.slice(1,-1).map((s,i) => {
          const [a,b] = map(steps[i]), [c,d] = map(s);
          const changed = [...a.keys()].filter(id => a.get(id) !== c.get(id));
          return [s.event,c.size-a.size,d.size-b.size,changed.length,s.newEdge?.shared ?? null,s.pushup?.length ?? 0];
        }),
        roots:steps.filter(s => s.event === 'pushup' && s.pulseNode.h === 1).map(s => s.roots.at(-1).sum)};
    }""")
    expected = [
        ["root",1,0,0,None,0], ["reuse",0,1,0,True,0], ["link",1,1,0,False,0],
        ["reuse",0,1,0,True,0], ["link",1,1,0,False,0], ["leaf",0,0,1,None,0],
        ["pushup",0,0,1,None,2], ["pushup",0,0,1,None,2],
    ]
    assert stats["changes"] == expected * 4 and stats["roots"] == [3,8,10,14], stats
    assert stats["count"] == 34 and stats["base"] == 7 and stats["result"] == 6
    assert stats["pair"] == [1,4] and len(stats["hits"]) == 2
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
    assert await layout(page,index=True) == "rgb(30, 30, 46)"
    links = await page.locator("#modules a").evaluate_all("links => links.map(a => a.getAttribute('href'))")
    assert links == [f"./{version}/{module}.html" for module in CASES for version in ("editorial","manim")], links
    if screenshot:
        await page.screenshot(path=SHOTS/"index.png",scale="css")
    assert not errors, errors
    return {"page":"index","links":len(links)}


async def verify_module(page,base,version,module,errors,screenshot):
    url = f"{base}{version}/{module}.html"
    picture, input_value, commands, expected = CASES[module]
    motion = version == "manim"
    await page.goto(f"{url}?preset=0&step={picture}")
    assert await layout(page) == ("rgb(17, 17, 27)" if motion else "rgb(30, 30, 46)")
    assert await page.locator("#custom").is_hidden()
    assert (await read_step(page))[0] == picture
    if screenshot:
        await page.screenshot(path=SHOTS/f"{module}-{version}.png",scale="css")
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
    frames = await sample_frames(page,motion)
    atom_count = None
    if module == "06-persistent-3d":
        atom_count = await atomic(page)
        await camera(page)
    await page.locator("#reset").click()
    assert (await read_step(page))[0] == 1
    await page.locator("#input-toggle").click()
    await expect(page.locator("#input-toggle")).to_have_attribute("aria-expanded","true")
    await page.locator("#initial").fill("invalid")
    await page.locator("#apply").click()
    assert await page.locator("#status").inner_text()
    await page.locator("#initial").fill(input_value)
    if commands:
        await page.locator("#quick button").first.click()
        assert await page.locator("#operations").input_value()
        await page.locator("#operations").fill(commands)
    await page.locator("#apply").click()
    assert await page.locator("#custom").is_hidden()
    assert await preset.input_value() == "custom"
    assert await page.evaluate("""({input,ops,module}) => VizModel.trace(module,input,ops).at(-1).result""",
                               {"input": input_value,"ops": commands,"module": module}) == expected
    total = (await read_step(page))[1]
    await seek(page,total)
    formula = await page.locator("#step-formula").inner_text()
    assert re.search(rf"=\s*{expected}$",formula), formula
    link = await page.locator("#alternate").get_attribute("href")
    assert parse_qs(urlsplit(link).query,keep_blank_values=True)["input"] == [input_value]
    await page.locator("#copy-embed").click()
    await expect(page.locator("#embed-copy-status")).to_have_text(re.compile("已复制|Ctrl\\+C"))
    code = await page.locator("#embed-code").input_value()
    start = "./visualizers/" if base.startswith("file:") else base
    assert f'src="{start}{version}/{module}.html?embed=1&amp;input=' in code and f"step={total}" in code
    assert not errors, errors
    return {"page":f"{version}/{module}",**{key:round(value,2) for key,value in timing.items()},
            "atomicSteps":atom_count,**frames}


async def verify_embed(page,base,version,module,errors):
    custom = {"embed":1,"preset":1,"step":2}
    if module == "07-permanent-tag":
        custom |= {"mode":"full","input":"8","ops":"RANGE 1 8 3\nQ 2 6"}
    await page.goto(f"{base}{version}/{module}.html?{urlencode(custom)}")
    await layout(page,embed=True)
    assert (await read_step(page))[0] == 2 and await page.locator(".top").count() == 0
    await page.locator("#next").click()
    assert (await read_step(page))[0] == 3
    switch = await page.locator("#embed-switch").get_attribute("href")
    full = await page.locator("#embed-full").get_attribute("href")
    switch_params,full_params = [parse_qs(urlsplit(link).query) for link in (switch,full)]
    assert switch_params["embed"] == ["1"] and "embed" not in full_params
    assert full_params["step"] == switch_params["step"] == ["3"]
    if module == "07-permanent-tag":
        assert switch_params["input"] == ["full 8"] and switch_params["mode"] == ["full"]
        assert switch_params["ops"] == [custom["ops"]]
    assert not errors, errors
    return {"page":f"{version}/{module}","viewport":"860x620"}


async def verify_blog(page,blog,pages_base,spec,directory,errors):
    version,module,params,name,_ = spec
    await page.goto(f"{blog}article/{name}/")
    iframe = page.locator("iframe")
    assert await iframe.evaluate("f => [f.clientWidth,f.clientHeight]") == [860,620]
    await expect(page.locator("body")).to_have_attribute("data-reported-height","620")
    child = next(frame for frame in page.frames if frame.url.startswith(pages_base))
    await layout(child,embed=True)
    assert (await read_step(child))[0] == params.get("step",1)
    path = directory/f"{name}.png"
    await page.screenshot(path=path,scale="css")
    await child.locator("#next").click()
    assert (await read_step(child))[0] == params.get("step",1)+1
    assert not errors,errors
    return str(path)


def verify_files():
    repo = ROOT.parent
    assert not (repo/"manim_scenes").exists() and not (ROOT/"manim"/"media").exists()
    assert not [path for path in ROOT.rglob("*") if path.suffix.lower() == ".mp4"]
    assert not list((ROOT/"assets").glob("manim-player.*"))
    protected = ["lesson.md","Segment_Tree.cpp","Persistent_Segment_Tree.cpp","README.md",
                 "DM_20261207172212_001.webp","image-1.png","image-2.png","image.png"]
    for filename in protected:
        head = subprocess.check_output(["git","rev-parse",f"HEAD:{filename}"],cwd=repo)
        worktree = subprocess.check_output(["git","hash-object",f"--path={filename}",filename],cwd=repo)
        assert worktree == head, f"{filename} differs from HEAD"
    summary = (repo/"CORRECTIONS_SUMMARY.md").read_text(encoding="utf-8")
    original = subprocess.check_output(["git","show","HEAD:CORRECTIONS_SUMMARY.md"],cwd=repo).decode("utf-8")
    assert summary.split("## 3.",1)[0] == original.split("## 3.",1)[0]
    entries = re.findall(r"\]\((visualizers/screenshots/[^)]+)\)\]\((visualizers/[^)]+\.html)\)",summary)
    assert len(set(entries)) == 20 and all((repo/img).is_file() and (repo/url).is_file() for img,url in entries)
    return {"protectedFiles":len(protected),"markdownScreenshotLinks":len(entries),"mp4Files":0}


async def verify(args):
    records = {"file":[],"http":[],"fileEmbeds":[],"httpEmbeds":[]}
    failures, blog_shots = [], []
    pages = [(v,m) for m in CASES for v in ("editorial","manim")]
    directory = args.embed_shots
    if directory:
        directory.mkdir(parents=True,exist_ok=True)
    flags = ["--proxy-server=direct://","--proxy-bypass-list=*",
             f"--host-resolver-rules=MAP {VISUALIZER_HOST} 127.0.0.1, MAP {BLOG_HOST} 127.0.0.1"]
    async with async_playwright() as playwright:
        executable = args.chromium
        if not executable and not Path(playwright.chromium.executable_path).is_file():
            executable = installed_chromium()
        browser = await playwright.chromium.launch(executable_path=executable,args=flags)
        version = browser.version
        with hosted_site() as (hosted,blog):
            for protocol,base in (("file",ROOT.as_uri()+"/"),("http",hosted)):
                origin = hosted.split(MOUNT)[0] if protocol == "http" else ""
                context = await browser.new_context(viewport=VIEWPORT,device_scale_factor=2)
                page = await context.new_page()
                errors = monitor(page,origin)
                name = f"{protocol}/index"
                try:
                    records[protocol].append(await verify_index(page,base,errors,protocol == "file"))
                    print(f"PASS {name}",flush=True)
                except Exception as error:
                    failures.append({"page":name,"error":str(error)})
                await context.close()

                for embed in (False,True):
                    context = await browser.new_context(viewport={"width":860,"height":620} if embed else VIEWPORT,device_scale_factor=2)
                    gate = asyncio.Semaphore(3)
                    async def check(edition,module):
                        async with gate:
                            page = await context.new_page()
                            errors = monitor(page,origin)
                            page.set_default_timeout(4500)
                            key = protocol + ("Embeds" if embed else "")
                            name = f"{key}/{edition}/{module}"
                            try:
                                if embed:
                                    result = await verify_embed(page,base,edition,module,errors)
                                else:
                                    result = await verify_module(page,base,edition,module,errors,protocol=="file")
                                records[key].append(result)
                                print(f"PASS {name}",flush=True)
                            except Exception as error:
                                failures.append({"page":name,"error":str(error)})
                                print(f"FAIL {name} {str(error)[:380]}",flush=True)
                            finally:
                                await page.close()
                    await asyncio.gather(*(check(edition,module) for edition,module in pages))
                    await context.close()
            if directory:
                context = await browser.new_context(viewport=BLOG_VIEWPORT,device_scale_factor=2)
                for spec in BLOG_PAGES:
                    page = await context.new_page()
                    errors = monitor(page,hosted.split(MOUNT)[0],blog.rstrip("/"))
                    try:
                        blog_shots.append(await verify_blog(page,blog,hosted,spec,directory,errors))
                        print(f"PASS blog/{spec[3]}",flush=True)
                    except Exception as error:
                        failures.append({"page":spec[3],"error":str(error)})
                    await page.close()
                await context.close()

            narrow = await browser.new_context(viewport={"width":390,"height":700},device_scale_factor=2)
            for route in ("index.html","editorial/06-persistent-3d.html","manim/08-tree-of-trees.html?embed=1"):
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
    except Exception as error:
        failures.append({"page":"repository","error":str(error)})
    screenshots = sorted(path.name for path in SHOTS.glob("*.png"))
    assert len(screenshots) == 21 and all(
        (SHOTS/name).read_bytes()[16:24] == bytes.fromhex("00000500000002d0") for name in screenshots
    )
    report = {"chromium":version,"viewport":VIEWPORT,"deviceScaleFactor":2,"httpMount":MOUNT,
              "counts":{kind:len(data) for kind,data in records.items()},
              "pages":{kind:sorted(data,key=lambda item:item["page"]) for kind,data in records.items()},
              "sampledAnimationFrames":sum(entry.get("animationFrames",0) for data in records.values() for entry in data),
              "blogScreenshots":blog_shots,"screenshots":screenshots,"assets":assets,"failures":failures}
    if args.report:
        args.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    summary = {key:value for key,value in report.items() if key not in {"pages","failures"}}
    summary["failures"] = [{"page":f["page"],"error":f["error"][:400]} for f in failures]
    print(json.dumps(summary,ensure_ascii=True,indent=2),flush=True)
    return bool(failures)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium",type=Path,help="installed Chromium executable")
    parser.add_argument("--embed-shots",type=Path,help="write the three blog screenshots to this directory")
    parser.add_argument("--report",type=Path,help="write the complete verification report as JSON")
    raise SystemExit(asyncio.run(verify(parser.parse_args())))
