"""Verify local, hosted, and embedded lessons with Playwright Chromium."""

import argparse
import asyncio
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
from contextlib import contextmanager
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.error import URLError
from urllib.parse import parse_qs, unquote, urlencode, urljoin, urlsplit
from urllib.request import urlopen

from playwright.async_api import async_playwright, expect


ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
VIEWPORT = {"width": 1280, "height": 720}
BLOG_VIEWPORT = {"width": 1280, "height": 800}
MOUNT = "/blog/segtree/visualizers/"
VISUALIZER_HOST = "segtree-viz.test"
BLOG_HOST = "segtree-blog.test"
BLOG_PAGES = (
    ("editorial", "06-persistent-3d", {"embed": 1}, "embed-06-editorial", "版本如何共享节点"),
    ("manim", "08-tree-of-trees", {"embed": 1, "step": 30}, "embed-08-manim", "二维更新如何进入两棵内层树"),
    ("editorial", "04-lazy-range", {"embed": 1, "preset": 0, "step": 9}, "embed-04-editorial", "什么时候下传懒标记"),
)
CASES = {
    "00-intro": ("2, 4 -1, 3 6", "ADD 4 -2\nQ 2 5\nRANGE 1 5 3\nQ 1 5", 27,
                 r"重算|路径|修改|ADD"),
    "01-build": ("7, -3 2, 8, 1, 5", "", 20, r"pushup|汇总|回溯"),
    "02-point-ops": ("9, -4 2, 8, 1", "Q 2\nADD 2 9\nQ 2", 5, r"pushup|回溯"),
    "03-range-query": ("9, -4 2, 8, 1", "Q 1 1\nQ 2 5\nQ 1 5", 16,
                       r"覆盖|返回|合并"),
    "04-lazy-range": ("9, -4 2, 8, 1", "RANGE 1 5 3\nRANGE 2 4 -5\nADD 3 6\nQ 2 4\nQ 1 5", 22,
                      r"pushdown|下传"),
    "05-dynamic-sparse": ("1000000000", "Q 1 7\nADD 987654321 -4\nADD 1 9\nQ 1 1000000000", 5,
                          r"分配|开点"),
    "06-persistent-3d": ("8", "ADD 2 4\nADD 8 6\nADD 1 5\nQ 2 3 1 8", 11,
                         r"差分|复用|复制"),
    "07-permanent-tag": ("full 8", "RANGE 1 8 2\nRANGE 2 7 3\nRANGE 4 8 -1\nQ 3 5", 13,
                         r"计算交集长度与贡献"),
    "08-tree-of-trees": ("4x4", "RECT 1 4 1 4 2\nRECT 2 3 2 4 -3\nQRECT 1 4 1 4\nQRECT 2 4 3 4", 0,
                         r"更新内层 val 树"),
    "09-lichao": ("10", "INS 1 10 2 -3\nINS 2 9 -1 10\nINS 10 10 0 30\nQ 8\nQ 10\nQ 2", 8,
                  r"反超|换|中点|比较"),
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
      iframe {{ display:block; border:1px solid #e5e7eb; border-radius:5px; box-sizing:content-box }}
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

    def failed(request):
        # Chromium cancels a pending media read when a step replaces its video.
        if request.resource_type == "media" and request.failure == "net::ERR_ABORTED":
            return
        errors.append(f"{request.url}: {request.failure}")

    page.on("console", message)
    page.on("pageerror", lambda error: errors.append(f"pageerror: {error}"))
    page.on("requestfailed", failed)
    page.on("request", lambda request: errors.append(f"network request: {request.url}")
            if request.url.startswith(("http://", "https://")) and
            not any(request.url.startswith(origin.rstrip("/") + "/") for origin in allowed_origins) else None)
    page.on("response", lambda response: errors.append(f"HTTP {response.status}: {response.url}")
            if response.status >= 400 else None)
    return errors


async def expect_step(page, position):
    await expect(page.locator("#step-count")).to_have_text(re.compile(rf"^\s*{position}\s*/\s*\d+\s*$"))


async def read_step(page):
    match = re.fullmatch(r"\s*(\d+)\s*/\s*(\d+)\s*", await page.locator("#step-count").inner_text())
    assert match, "step counter should be current / total"
    return tuple(map(int, match.groups()))


async def seek(page, index):
    await page.locator("#progress").evaluate("""(element, index) => {
        element.value = index;
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
    }""", index)
    await expect_step(page, index + 1)


async def video_ready(page, origin="file:///"):
    await expect(page.locator("#video")).to_be_visible()
    await page.wait_for_function("""() => {
        const video = document.querySelector('#video');
        return video.readyState >= 2 && video.videoWidth === 960 && video.videoHeight === 540;
    }""", timeout=10000)
    assert (await page.locator("#video").evaluate("video => video.currentSrc")).startswith(origin), page.url


async def settle_video(page):
    await page.locator("#video").evaluate("""async video => {
        video.pause();
        const time = Math.max(0, video.duration - 1 / 48);
        if (Math.abs(time - video.currentTime) > .001) {
            const settled = new Promise(resolve => video.addEventListener('seeked', resolve, {once: true}));
            video.currentTime = time;
            await settled;
        }
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }""")


async def visible_layout(page, selectors):
    failures = await page.evaluate("""selectors => {
        const failures = [];
        if (document.documentElement.scrollWidth > innerWidth) failures.push('horizontal page overflow');
        const seen = [];
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (!element) { failures.push('missing ' + selector); continue; }
            const rect = element.getBoundingClientRect();
            if (rect.width < 1 || rect.height < 1 || rect.x < -1 || rect.right > innerWidth + 1 ||
                rect.y < -1 || rect.bottom > innerHeight + 1) {
                failures.push(`${selector} outside ${innerWidth}x${innerHeight}: ${JSON.stringify(rect.toJSON())}`);
            }
            if (element.tagName === 'BUTTON' && element.scrollWidth > element.clientWidth + 1) {
                failures.push('clipped button text: ' + selector);
            }
            for (const [name, other] of seen) {
                const x = Math.min(rect.right, other.right) - Math.max(rect.x, other.x);
                const y = Math.min(rect.bottom, other.bottom) - Math.max(rect.y, other.y);
                if (x > 2 && y > 2) failures.push(`overlap: ${name} and ${selector}`);
            }
            seen.push([selector, rect]);
        }
        return failures;
    }""", selectors)
    assert not failures, f"{page.url}: {failures}"


async def shot(page, name, directory=SHOTS):
    target = directory / f"{name}.png"
    await page.evaluate("document.fonts.ready")
    await page.screenshot(path=target, animations="disabled", full_page=False)
    with target.open("rb") as file:
        header = file.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", header[16:24]) == tuple(page.viewport_size.values())


def verify_markdown():
    guide = ROOT.parent / "CORRECTIONS_SUMMARY.md"
    pairs = re.findall(r"\[!\[[^\]]+\]\((visualizers/screenshots/[^)]+)\)\]\((visualizers/[^)]+)\)",
                       guide.read_text(encoding="utf-8"))
    expected = {(f"visualizers/screenshots/{module}-{edition}.png", f"visualizers/{edition}/{module}.html")
                for module in CASES for edition in ("editorial", "manim")}
    assert len(pairs) == len(expected) and set(pairs) == expected, "Markdown image or target does not match its edition"
    assert all((guide.parent / path).is_file() for pair in pairs for path in pair), "broken relative Markdown link"
    return len(pairs)


async def verify_index(page, errors, base):
    await page.goto(urljoin(base, "index.html"), wait_until="load")
    hrefs = await page.locator("a[href]").evaluate_all("links => links.map(link => link.href)")
    expected = {urljoin(base, f"{variant}/{module}.html")
                for module in CASES for variant in ("editorial", "manim")}
    assert expected <= set(hrefs), f"missing module links: {expected - set(hrefs)}"
    await visible_layout(page, ["h1", *[f".module-card:nth-child({i})" for i in range(1, 11)]])
    if base.startswith("file:"):
        await expect(page.locator("#lesson-link")).to_be_visible()
        assert (ROOT.parent / "lesson.md").as_uri() in hrefs
        await shot(page, "index")
    else:
        await expect(page.locator("#lesson-link")).to_be_hidden()
    assert not errors, errors
    return {"page": "index", "links": len(expected), "errors": 0}


async def screenshot_step(page, module, preset):
    if module == "08-tree-of-trees" and preset == 0:
        await seek(page, 29)
        return await page.locator("#step-title").inner_text()
    best = await page.evaluate("""([id, pattern, preset]) => {
        const item = VizModel.modules[id].presets[preset];
        const trace = VizModel.trace(id, item.input, item.ops);
        const middle = id === '06-persistent-3d' ? (trace.length - 1) * .8 : (trace.length - 1) * .60;
        const rank = trace.map((step, i) => ({
            i, score: (new RegExp(pattern, 'i').test(step.title) ? 20 : 0) - Math.abs(i - middle)
        })).filter(({i}) => i > 0 && i < trace.length - 1).sort((a, b) => b.score - a.score);
        return rank[0]?.i ?? Math.floor(middle);
    }""", [module, CASES[module][3], preset])
    await seek(page, best)
    return await page.locator("#step-title").inner_text()


async def check_canvas(page):
    canvas = page.locator("#persistent")
    await expect(canvas).to_be_visible()
    await page.locator("#view-3d").click()
    await canvas.scroll_into_view_if_needed()
    await page.wait_for_function("""() => {
        const {labels, yaw} = document.querySelector('#persistent').dataset;
        return labels && Math.abs(Number(yaw) + .45) < .01;
    }""")
    origin = await canvas.evaluate("element => Number(element.dataset.yaw)")
    before = await canvas.evaluate("""canvas => {
        const {data} = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
        const unique = new Set();
        for (let i = 0; i < data.length; i += 4 * 11) unique.add(data.slice(i, i + 4).join(','));
        return { pixels: unique.size, bytes: canvas.toDataURL() };
    }""")
    assert before["pixels"] > 15, "empty persistent-tree canvas"
    rect = await canvas.bounding_box()
    x, y = rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 74, y + 32, steps=8)
    await page.mouse.up()
    await page.wait_for_function("""yaw => Math.abs(Number(document.querySelector('#persistent').dataset.yaw) - yaw) > .2""", arg=origin)
    assert before["bytes"] != await canvas.evaluate("canvas => canvas.toDataURL()"), "drag left canvas unchanged"
    for mode, yaw in (("top", .08), ("front", 0), ("3d", -.45)):
        await page.locator(f"#view-{mode}").click()
        await expect(page.locator(f"#view-{mode}")).to_have_attribute("aria-pressed", "true")
        await page.wait_for_function("yaw => Math.abs(Number(document.querySelector('#persistent').dataset.yaw) - yaw) < .015", arg=yaw)
        problem = await canvas.evaluate("""canvas => {
            const labels = JSON.parse(canvas.dataset.labels);
            if (labels.length < 2) return 'not enough version labels';
            for (const [i, label] of labels.entries()) {
                if (label.x < 0 || label.y < 0 || label.x + label.w > canvas.clientWidth + 1 ||
                    label.y + label.h > canvas.clientHeight + 1) return 'clipped version label';
                for (const other of labels.slice(i + 1)) {
                    if (Math.min(label.x + label.w, other.x + other.w) > Math.max(label.x, other.x) &&
                        Math.min(label.y + label.h, other.y + other.h) > Math.max(label.y, other.y)) {
                        return 'overlapping version labels';
                    }
                }
            }
            return '';
        }""")
        assert not problem, f"{mode}: {problem}"
    snapshot = await canvas.evaluate("canvas => canvas.toDataURL()")
    await page.mouse.move(x, y)
    await page.mouse.wheel(0, -120)
    await page.wait_for_function("pixels => document.querySelector('#persistent').toDataURL() !== pixels", arg=snapshot)


async def check_live(page, module):
    if module == "06-persistent-3d":
        await seek(page, (await read_step(page))[1] - 1)
        await check_canvas(page)
        return
    diagram = page.locator("#diagram")
    await expect(diagram).to_be_visible()
    count = await diagram.locator("line,rect,circle,path,polyline,polygon,text").count()
    assert count > 5, f"only {count} SVG marks on {module}"
    if module == "08-tree-of-trees":
        outer = diagram.locator("[data-focus]")
        assert await outer.count() >= 7, "missing focusable outer nodes"
        before = await diagram.inner_html()
        await outer.last.click()
        assert before != await diagram.inner_html(), "click did not switch inner trees"


async def check_embed_copy(page, expected_page, mode, step, fields):
    await page.evaluate("""() => Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {
        writeText: async text => { window.copiedSnippet = text; }
    }})""")
    await page.locator("#copy-embed").click()
    await expect(page.locator("#embed-copy-status")).to_have_text("已复制")
    snippet = await page.evaluate("""() => {
        const template = document.createElement('template');
        template.innerHTML = window.copiedSnippet;
        const frame = template.content.firstElementChild;
        return [frame.tagName, frame.getAttribute('src'), frame.width, frame.height, frame.title];
    }""")
    tag, url, width, height, title = snippet
    assert (tag, width, height) == ("IFRAME", "100%", "620") and title, snippet
    expected_path = f"./visualizers/{expected_page}" if mode == "file" else expected_page
    assert url.split("?", 1)[0] == expected_path, url
    assert parse_qs(urlsplit(url).query) == {"embed": ["1"], "step": [str(step)], **fields}, url


async def verify_module(page, version, module, errors, skip_media, base):
    url = urljoin(base, f"{version}/{module}.html")
    await page.goto(url, wait_until="load")
    is_manim = version == "manim"
    local = base.startswith("file:")
    body = page.locator("body")
    await expect(body).to_have_attribute("data-module", module)
    await expect(body).to_have_attribute("data-version", version)
    assert await page.locator('script[type="module"]').count() == 0, "offline pages must use classic scripts"
    hrefs = {href.split("?", 1)[0]
             for href in await page.locator("a[href]").evaluate_all("links => links.map(link => link.href)")}
    other = "editorial" if is_manim else "manim"
    assert urljoin(base, f"{other}/{module}.html") in hrefs, "missing edition switch"
    assert urljoin(base, "index.html") in hrefs, "missing portal return"
    if is_manim:
        if local:
            await page.locator("#custom").evaluate("details => { details.open = true; }")
            await expect(page.locator("#bridge")).to_be_visible()
            await page.locator("#custom").evaluate("details => { details.open = false; }")
        else:
            await expect(page.locator("#bridge")).to_be_hidden()
    choice = page.locator("#preset")
    assert await choice.locator("option").count() >= 3
    await expect_step(page, 1)
    first_url = None
    if is_manim and not skip_media:
        await video_ready(page, base)
        first_url = await page.locator("#video").evaluate("video => video.currentSrc")

    for preset in ("1", "2", "0"):
        await choice.select_option(preset)
        await expect_step(page, 1)
        expected_total = await page.evaluate("""([id, index]) => {
            const {input, ops} = VizModel.modules[id].presets[index];
            return VizModel.trace(id, input, ops).length;
        }""", [module, preset])
        assert (await read_step(page))[1] == expected_total, f"wrong trace for preset {preset}"
        if is_manim and preset != "2" and not skip_media:
            await video_ready(page, base)
            source = await page.locator("#video").evaluate("video => video.currentSrc")
            assert (source == first_url) is (preset == "0"), f"stale video for preset {preset}"

    active_preset = int(module == "07-permanent-tag")
    if is_manim and skip_media:
        active_preset = 2
    if active_preset:
        await choice.select_option(str(active_preset))
    title = await screenshot_step(page, module, active_preset)
    graphic = "#persistent" if module == "06-persistent-3d" else "#diagram"
    if is_manim and not skip_media:
        graphic = "#video"
        await video_ready(page, base)
        if local or module == "08-tree-of-trees":
            await settle_video(page)
    await visible_layout(page, ["h1", graphic, "#preset", "#step-title", "#step-detail",
                                "#prev", "#next", "#reset", "#play", "#speed", "#progress", "#copy-embed"])
    capture_position = (await read_step(page))[0]
    if local and not (is_manim and skip_media):
        await shot(page, f"{module}-{version}")
    clip_params = {"engine": ["live" if skip_media else "video"]} if is_manim else {}
    await check_embed_copy(page, f"{version}/{module}.html" if local else url,
                           "file" if local else "hosted", capture_position,
                           {"preset": [str(active_preset)], **clip_params})

    await page.locator("#reset").click()
    await expect_step(page, 1)
    await page.locator("#next").click()
    await expect_step(page, 2)
    if is_manim and not skip_media:
        await video_ready(page, base)
        replay = page.locator("#replay")
        await replay.click()
        await page.wait_for_function("document.querySelector('#video').currentTime > 0")
    await page.locator("#prev").click()
    await expect_step(page, 1)
    await page.evaluate("document.activeElement.blur()")
    await page.keyboard.press("ArrowRight")
    await expect_step(page, 2)
    await page.keyboard.press("ArrowLeft")
    await expect_step(page, 1)
    progress = await page.locator("#progress").bounding_box()
    center_y = progress["y"] + progress["height"] / 2
    await page.mouse.move(progress["x"] + 7, center_y)
    await page.mouse.down()
    await page.mouse.move(progress["x"] + progress["width"] * .72, center_y, steps=8)
    await page.mouse.up()
    assert (await read_step(page))[0] > 1, "progress drag did not change step"
    await page.locator("#reset").click()
    speed = page.locator("#speed")
    for rate in ("0.5", "1", "1.5", "2"):
        await speed.select_option(rate)
        await expect(speed).to_have_value(rate)
    if is_manim and not skip_media:
        await page.wait_for_function("document.querySelector('#video').playbackRate === 2")
    await page.evaluate("document.activeElement.blur()")
    await page.keyboard.press("Space")
    await page.wait_for_function("parseInt(document.querySelector('#step-count').textContent, 10) > 1")
    await page.keyboard.press("Space")
    paused_at, total = await read_step(page)
    assert paused_at < total, "auto-play reached the end before pause was exercised"
    await page.wait_for_timeout(1200)
    await expect_step(page, paused_at)

    await page.locator("#custom").evaluate("details => { details.open = true; }")
    initial = page.locator("#initial")
    if CASES[module][1]:
        operation_field = page.locator("#operations")
        previous_ops = await operation_field.input_value()
        await page.locator("#quick button[data-command]").first.click()
        assert previous_ops != await operation_field.input_value(), "quick operation did not insert a command"
        await operation_field.fill(previous_ops)
    await initial.fill("invalid_input")
    await page.locator("#apply").click()
    await expect(page.locator("#status")).not_to_have_text("")
    await expect_step(page, paused_at)
    sample, ops, answer, _ = CASES[module]
    await initial.fill(sample)
    if ops:
        await page.locator("#operations").fill(ops)
    await page.locator("#apply").click()
    await expect_step(page, 1)
    if is_manim:
        await expect(page.locator("#video")).to_be_hidden()
        await expect(page.locator("#engine")).to_contain_text(re.compile(r"实时"))
        if await page.locator("#cli").count():
            cli = await page.locator("#cli").evaluate("element => element.value || element.textContent")
            assert "manim_scenes/render.py" in cli, "missing reproducible custom render command"
        await page.locator("#play").click()
        await page.wait_for_function("parseInt(document.querySelector('#step-count').textContent, 10) > 1")
        await page.locator("#play").click()
    await check_live(page, module)
    _, total = await read_step(page)
    await seek(page, total - 1)
    if answer is not None:
        await expect(page.locator("#step-result")).to_contain_text(re.compile(rf"(?<![\d.-]){answer}(?![\d.])"))
    await page.locator("#custom").evaluate("details => { details.open = false; }")
    custom_fields = {"input": [sample], **({"ops": [ops]} if ops else {}),
                     **({"engine": ["live"]} if is_manim else {})}
    await check_embed_copy(page, f"{version}/{module}.html" if local else url,
                           "file" if local else "hosted", total, custom_fields)
    assert not errors, errors
    return {"page": f"{version}/{module}", "errors": 0, "screenshotStep": title,
            "previewStepNumber": capture_position, "embedCopy": True,
            "customSteps": total, "customResult": answer, "video": bool(first_url),
            "dragAndLabels": module == "06-persistent-3d"}


async def verify_clips(context, base):
    manifest = ROOT / "manim" / "media" / "sections.js"
    listing = await context.new_page()
    await listing.goto(urljoin(base, "manim/00-intro.html"))
    assert manifest.is_file(), f"missing video manifest: {manifest}"
    files = await listing.evaluate("""() => Object.entries(ManimSections).flatMap(([id, presets]) => {
        const out = [];
        if (Object.keys(presets).length < 2) throw Error(id + ': missing rendered preset');
        for (const [p, clips] of Object.entries(presets)) {
            const {input, ops} = VizModel.modules[id].presets[p];
            const expected = VizModel.trace(id, input, ops).length;
            if (clips.length !== expected) throw Error(`${id} preset ${p}: expected ${expected}, got ${clips.length}`);
            out.push(...clips.map(path => new URL(path, location.href).href));
        }
        return out;
    })""")
    await listing.close()
    paths = sorted((manifest.parent).rglob("*.mp4"))
    assert len(files) == len(set(files)) and set(files) == {
        urljoin(base, path.relative_to(ROOT).as_posix()) for path in paths
    }, "manifest and MP4 set differ"
    assert len(files) >= 353, f"missing section videos: {len(files)}"
    size = sum(path.stat().st_size for path in paths)
    assert 0 < size <= 12_000_000, f"media exceeds 12 MB: {size}"

    async def worker(batch):
        page = await context.new_page()
        errors = monitor(page, base)
        await page.goto(urljoin(base, "index.html"))
        try:
            for url in batch:
                await page.evaluate("""url => new Promise((resolve, reject) => {
                    const video = document.createElement('video');
                    video.muted = true;
                    video.playsInline = true;
                    video.style.cssText = 'position:fixed;inset:0;width:960px;height:540px;z-index:1000';
                    const finish = error => {
                        clearTimeout(deadline);
                        video.pause();
                        video.removeAttribute('src');
                        video.remove();
                        if (error) reject(Error(error + ' ' + url));
                        else resolve();
                    };
                    const deadline = setTimeout(() => finish('Timed out decoding'), 10000);
                    video.onerror = () => finish(video.error.message || 'Media error');
                    video.onloadeddata = () => {
                        if (video.readyState < 2 || video.videoWidth !== 960 || video.videoHeight !== 540 ||
                            !Number.isFinite(video.duration) || video.duration <= 0) {
                            finish('Invalid video metadata');
                            return;
                        }
                        video.requestVideoFrameCallback((_, frame) => {
                            if (frame.mediaTime > 0) finish();
                            else video.requestVideoFrameCallback((_, next) => {
                                if (next.mediaTime > 0) finish();
                            });
                        });
                        video.play().catch(error => finish(error.message));
                    };
                    document.body.append(video);
                    video.src = url;
                })""", url)
            assert not errors, errors
        finally:
            await page.close()

    await asyncio.gather(*(worker(files[i::6]) for i in range(6)))
    return {"clipsDecodedAndPlayed": len(files), "totalBytes": size, "resolution": "960x540"}


async def embed_layout(page, version, module, graphic):
    await expect(page.locator("body")).to_have_attribute("data-embed", "true")
    await expect(page.locator(".nav")).to_be_hidden()
    await expect(page.locator(".heading")).to_be_hidden()
    await expect(page.locator("#copy-embed")).to_be_hidden()
    selectors = [".embed-bar h1", "#embed-switch", "#embed-full", graphic, "#preset", "#prev",
                 "#next", "#reset", "#play", "#speed", "#progress", "#step-count"]
    if module == "06-persistent-3d":
        selectors.extend(["#view-3d", "#view-front", "#view-top"])
    if graphic == "#video":
        selectors.append("#replay")
    await visible_layout(page, selectors)
    assert await page.evaluate("document.documentElement.scrollHeight <= innerHeight + 1"), \
        f"vertical overflow in {version}/{module} at {page.url}"


async def verify_embed_contract(context, base, version, module):
    page = await context.new_page()
    errors = monitor(page, base)
    url = urljoin(base, f"{version}/{module}.html")
    live_graphic = "#persistent" if module == "06-persistent-3d" else "#diagram"
    try:
        params = {"embed": 1, "preset": 1, "step": 2, **({"engine": "live"} if version == "manim" else {})}
        await page.goto(f"{url}?{urlencode(params)}")
        await expect(page.locator("#preset")).to_have_value("1")
        await expect_step(page, 2)
        await expect(page.locator(live_graphic)).to_be_visible()
        if version == "manim":
            await expect(page.locator("#video")).to_be_hidden()
        for width, height in ((760, 580), (860, 620), (960, 640)):
            await page.set_viewport_size({"width": width, "height": height})
            await embed_layout(page, version, module, live_graphic)
        await page.locator("#next").click()
        await expect_step(page, 3)
        await page.locator("#prev").click()
        await expect_step(page, 2)

        sample, ops, answer, _ = CASES[module]
        custom = {"embed": 1, "step": 99999, "input": sample, **({"ops": ops} if ops else {})}
        if module == "07-permanent-tag":
            custom["mode"], custom["input"] = sample.split()
        if version == "manim":
            custom["engine"] = "video"  # Custom input still uses live rendering.
        await page.goto(f"{url}?{urlencode(custom)}")
        await expect(page.locator("#preset")).to_have_value("custom")
        await expect(page.locator("#initial")).to_have_value(sample)
        if ops:
            await expect(page.locator("#operations")).to_have_value(ops)
        position, total = await read_step(page)
        assert position == total, f"out-of-range step not clamped: {position}/{total}"
        await expect(page.locator("#step-result")).to_contain_text(re.compile(rf"(?<![\d.-]){answer}(?![\d.])"))
        if version == "manim":
            await expect(page.locator("#video")).to_be_hidden()
            await expect(page.locator("#engine")).to_contain_text("实时")
            await expect(page.locator("#bridge")).to_be_hidden()

        other = "editorial" if version == "manim" else "manim"
        shared = {"input": [sample], "step": [str(total)], **({"ops": [ops]} if ops else {})}
        for selector, target, frame in (("#embed-switch", other, True), ("#embed-full", version, False)):
            anchor = page.locator(selector)
            href = await anchor.evaluate("anchor => anchor.href")
            assert href.split("?", 1)[0] == urljoin(base, f"{target}/{module}.html"), href
            values = parse_qs(urlsplit(href).query)
            for key, value in shared.items():
                assert values.get(key) == value, (selector, key, href)
            assert (values.get("embed") == ["1"]) is frame, href
            if not frame:
                await expect(anchor).to_have_attribute("target", "_blank")
                await expect(anchor).to_have_attribute("rel", re.compile(r"\bnoopener\b"))

        if version == "manim":
            await page.goto(f"{url}?embed=1&preset=0&step=2&engine=video")
            await expect_step(page, 2)
            await video_ready(page, base)
            await embed_layout(page, version, module, "#video")
        assert not errors, errors
        return {"page": f"{version}/{module}", "viewports": ["760x580", "860x620", "960x640"],
                "presetAndStep": True, "customUrl": True, "switchAndFull": True, "errors": 0}
    finally:
        await page.close()


async def check_highlight_labels(frame):
    counts = await frame.locator("#video").evaluate("""video => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0);
        const count = (x, y, predicate) => {
            const pixels = ctx.getImageData(x, y, 58, 12).data;
            let count = 0;
            for (let i = 0; i < pixels.length; i += 4) {
                if (predicate(pixels[i], pixels[i+1], pixels[i+2])) count++;
            }
            return count;
        };
        return { interval: count(827, 158, (r,g,b) => r > 110 && b > 125),
                 value: count(827, 175, (r,g,b) => r > 160 && g > 120 && b < 130) };
    }""")
    assert counts["interval"] > 20 and counts["value"] > 5, f"highlighted val labels missing: {counts}"
    return counts


async def verify_blog(context, base, blog, directory):
    results = []
    for version, module, params, name, _ in BLOG_PAGES:
        page = await context.new_page()
        errors = monitor(page, base, blog)
        try:
            await page.set_viewport_size(BLOG_VIEWPORT)
            await page.goto(urljoin(blog, f"article/{name}/"), wait_until="load")
            frame_element = page.locator("iframe")
            await expect(frame_element).to_have_attribute("width", "100%")
            await expect(frame_element).to_have_attribute("height", "620")
            await visible_layout(page, ["h1", "iframe"])
            frame_url = await frame_element.evaluate("iframe => iframe.src")
            assert frame_url == f"{urljoin(base, f'{version}/{module}.html')}?{urlencode(params)}"
            frame = page.frame(url=frame_url)
            assert frame is not None, frame_url
            dimensions = await frame.evaluate("[innerWidth, innerHeight]")
            assert dimensions == [860, 620], dimensions
            await expect(page.locator("body")).to_have_attribute("data-reported-height", re.compile(r"^6\d{2}$"))
            initial = params.get("step", 1)
            await expect_step(frame, initial)
            graphic = "#video" if version == "manim" else "#persistent" if module == "06-persistent-3d" else "#diagram"
            await embed_layout(frame, version, module, graphic)
            counts = None
            if version == "manim":
                await video_ready(frame, base)
                await settle_video(frame)
                counts = await check_highlight_labels(frame)
            if module == "06-persistent-3d":
                for position in range(2, 6):
                    await frame.locator("#next").click()
                    await expect_step(frame, position)
                await frame.wait_for_function("JSON.parse(document.querySelector('#persistent').dataset.labels || '[]').length === 5")
            await shot(page, name, directory)
            current, _ = await read_step(frame)
            await frame.locator("#next").click()
            await expect_step(frame, current + 1)
            await frame.locator("#prev").click()
            await expect_step(frame, current)
            if module == "06-persistent-3d":
                canvas = frame.locator("#persistent")
                box = await canvas.bounding_box()
                x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
                await page.mouse.move(x, y)
                await page.mouse.down()
                await page.mouse.move(x + 75, y + 20, steps=8)
                await page.mouse.up()
                await frame.wait_for_function("Math.abs(Number(document.querySelector('#persistent').dataset.yaw) + .45) > .3")
            if version == "manim":
                await video_ready(frame, base)
                await frame.locator("#replay").click()
                await frame.wait_for_function("document.querySelector('#video').currentTime > 0")
            assert not errors, errors
            result = {"screenshot": f"{name}.png", "frameWidth": 860, "frameHeight": 620,
                      "step": current, "crossOriginHeightMessage": True, "errors": 0}
            if counts:
                result["highlightLabelPixels"] = counts
            results.append(result)
        finally:
            await page.close()
    return results


async def verify_bridge(context):
    origin = "http://127.0.0.1:8765"
    server_path = ROOT.parent / "manim_scenes" / "server.py"

    def healthy():
        try:
            with urlopen(f"{origin}/health", timeout=1) as response:
                return json.load(response).get("status") == "ready"
        except (URLError, ValueError, OSError):
            return False

    assert not await asyncio.to_thread(healthy), "a Manim bridge is already using port 8765"
    with tempfile.TemporaryFile() as log, subprocess.Popen(
        [sys.executable, "-u", str(server_path)], cwd=ROOT.parent, stdout=log, stderr=log,
    ) as server:
        try:
            for _ in range(45):
                if await asyncio.to_thread(healthy):
                    break
                assert server.poll() is None, "local bridge exited before reporting ready"
                await asyncio.sleep(.2)
            else:
                raise AssertionError("local bridge failed to start")

            page = await context.new_page()
            errors = monitor(page, origin)
            try:
                await page.goto((ROOT / "manim" / "01-build.html").as_uri())
                await page.locator("#custom").evaluate("details => { details.open = true; }")
                await page.locator("#initial").fill("17 -4")
                await page.locator("#bridge").click()
                await page.wait_for_function("""origin => {
                    const video = document.querySelector('#video');
                    return video.currentSrc.startsWith(origin + '/media/') && video.readyState >= 2;
                }""", arg=origin, timeout=180000)
                await video_ready(page, origin)
                await expect_step(page, 1)
                _, steps = await read_step(page)
                await seek(page, steps - 1)
                await video_ready(page, origin)
                await expect(page.locator("#step-result")).to_contain_text("13")
                assert not errors, errors
                return {"customInput": "17 -4", "renderedSections": steps, "errors": 0}
            finally:
                await page.close()
        except Exception as error:
            log.seek(0)
            raise RuntimeError(f"{error}\nBridge output:\n{log.read().decode(errors='replace')}") from error
        finally:
            if server.poll() is None:
                server.terminate()
            server.wait(timeout=15)


async def verify(args):
    records = {"file": [], "http": [], "embed": []}
    failures = []
    media = {}
    bridge = None
    blog_shots = None
    markdown = None
    loopback_button = None

    pages = [(None, "index"), *((variant, module) for variant in ("editorial", "manim") for module in CASES)]
    if args.page:
        pages = [(version, module) for version, module in pages
                 if module == args.page or (version and f"{version}/{module}" == args.page)]
        assert pages, f"unknown page {args.page}"

    async def run(name, action, errors=None):
        try:
            result = await action
            print(f"PASS {name}", flush=True)
            return result
        except Exception as error:
            failures.append({"page": name, "error": str(error), "browserErrors": errors or []})
            print(f"FAIL {name}: {error}", flush=True)
            return None

    async def batches(items, action):
        for start in range(0, len(items), 3):
            await asyncio.gather(*(action(*params) for params in items[start:start + 3]))

    with hosted_site() as (http_base, blog), tempfile.TemporaryDirectory(prefix="segtree-embeds-") as temporary:
        directory = args.embed_shots or Path(temporary)
        directory.mkdir(parents=True, exist_ok=True)
        async with async_playwright() as playwright:
            executable = args.chromium or installed_chromium()
            launch = {"executable_path": executable} if executable else {}
            flags = ["--proxy-server=direct://", "--proxy-bypass-list=*",
                     f"--host-resolver-rules=MAP {VISUALIZER_HOST} 127.0.0.1, MAP {BLOG_HOST} 127.0.0.1"]
            async with await playwright.chromium.launch(headless=True, args=flags, **launch) as browser:
                browser_version = browser.version
                print(f"Chromium {browser_version}", flush=True)
                context = await browser.new_context(viewport=VIEWPORT, device_scale_factor=1)

                async def check(protocol, base, version, module):
                    name = f"{version}/{module}" if version else "index"
                    page = await context.new_page()
                    errors = monitor(page, base)
                    try:
                        record = await run(f"{protocol}/{name}",
                                           verify_module(page, version, module, errors, args.skip_media, base) if version
                                           else verify_index(page, errors, base), errors)
                        if record:
                            records[protocol].append(record)
                    finally:
                        await page.close()

                async def embed(version, module):
                    record = await run(f"embed/{version}/{module}", verify_embed_contract(context, http_base, version, module))
                    if record:
                        records["embed"].append(record)

                methods = {"file": ROOT.as_uri() + "/", "http": http_base}
                protocols = tuple(methods) if args.protocol == "both" else (args.protocol,)
                for protocol in protocols:
                    base = methods[protocol]
                    if not args.media_only and not args.embeds_only:
                        await batches([(protocol, base, *page) for page in pages], check)
                    if not (args.skip_media or args.embeds_only) and (args.media_only or not args.page):
                        media[protocol] = await run(f"{protocol}/all clips", verify_clips(context, base))
                if "http" in protocols and not args.media_only and not args.skip_media:
                    await batches([(version, module) for version, module in pages if version], embed)
                    if not args.page:
                        blog_shots = await run("cross-origin blog with three iframes", verify_blog(context, http_base, blog, directory))
                        host = f"http://127.0.0.1:{urlsplit(http_base).port}"
                        loopback = await context.new_page()
                        try:
                            loopback_errors = monitor(loopback, host)
                            await loopback.goto(f"{host}{MOUNT}manim/01-build.html")
                            await loopback.locator("#custom").evaluate("details => { details.open = true; }")
                            await expect(loopback.locator("#bridge")).to_be_visible()
                            assert not loopback_errors, loopback_errors
                            loopback_button = True
                            print("PASS loopback Manim bridge button", flush=True)
                        except Exception as error:
                            failures.append({"page": "loopback Manim bridge button", "error": str(error)})
                        finally:
                            await loopback.close()
                if not (args.page or args.media_only or args.skip_media or args.embeds_only):
                    try:
                        markdown = verify_markdown()
                        print(f"PASS Markdown links ({markdown})", flush=True)
                    except Exception as error:
                        failures.append({"page": "Markdown links", "error": str(error)})
                if args.bridge:
                    bridge = await run("local Manim bridge", verify_bridge(context))
                await context.close()
    filenames = sorted(path.name for path in SHOTS.glob("*.png"))
    sorted_records = {kind: sorted(items, key=lambda entry: entry["page"]) for kind, items in records.items()}
    report = {"chromium": browser_version, "protocols": list(protocols), "viewport": VIEWPORT, "httpMount": MOUNT,
              "pages": sorted_records["file"], "hostedPages": sorted_records["http"], "embeds": sorted_records["embed"],
              "media": media.get("file"), "hostedMedia": media.get("http"), "bridge": bridge,
              "blogScreenshots": blog_shots, "loopbackBridgeButton": loopback_button,
              "screenshots": len(filenames), "screenshotFiles": filenames,
              "markdownScreenshotLinks": markdown, "failures": failures}
    if args.report:
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=True, indent=2), flush=True)
    return int(bool(failures))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path, help="installed Chromium executable")
    parser.add_argument("--page", help="a module ID, variant/module, or index")
    parser.add_argument("--protocol", choices=("both", "file", "http"), default="both", help="which delivery modes to check")
    parser.add_argument("--skip-media", action="store_true", help="useful before videos are rendered")
    parser.add_argument("--media-only", action="store_true", help="decode and play every exported file")
    parser.add_argument("--embeds-only", action="store_true", help="check the URL contract and real blog iframes")
    parser.add_argument("--embed-shots", type=Path, help="save three blog screenshots outside the repository")
    parser.add_argument("--bridge", action="store_true", help="render a custom input via the optional local server")
    parser.add_argument("--report", type=Path, help="write the acceptance report to a UTF-8 JSON file")
    SHOTS.mkdir(exist_ok=True)
    raise SystemExit(asyncio.run(verify(parser.parse_args())))
