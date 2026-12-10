"""Optional loopback bridge from a local Manim player to the Python renderer."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import shutil
from threading import Lock
from urllib.parse import urlparse
from uuid import uuid4

from render import WORK, render_sections
from viz_trace import build_trace


JOB_PATH = re.compile(r"/jobs/([0-9a-f]{32})$")
VIDEO_PATH = re.compile(r"/media/([0-9a-f]{32})/(step-\d{2,4}\.mp4)$")
RANGE = re.compile(r"bytes=(\d*)-(\d*)$")
LOOPBACK_ORIGIN = re.compile(r"https?://(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?")
MEDIA = WORK / "bridge"


class Bridge(ThreadingHTTPServer):
    def __init__(self, port):
        super().__init__(("127.0.0.1", port), Handler)
        self.jobs = {}
        self.lock = Lock()
        self.worker = ThreadPoolExecutor(max_workers=1)

    def start_render(self, module, steps):
        with self.lock:
            pending = sum(item["status"] in {"queued", "rendering"} for item in self.jobs.values())
            if pending >= 3:
                return None
            finished = [job for job, item in self.jobs.items() if item["status"] in {"ready", "error"}]
            for old in finished[:-11]:
                self.jobs.pop(old)
                target = (MEDIA / old).resolve()
                if target.is_dir() and target.parent == MEDIA.resolve():
                    shutil.rmtree(target)
            job = uuid4().hex
            self.jobs[job] = {"job": job, "status": "queued"}
        self.worker.submit(self.render_job, job, module, steps)
        return job

    def render_job(self, job, module, steps):
        self.update(job, "rendering")
        try:
            sections = render_sections(module, steps, MEDIA / job)
        except Exception as error:
            print(f"Manim {job}: {error}", flush=True)
            self.update(job, "error", error="Manim 渲染失败。请查看本地服务终端。")
            return
        origin = f"http://127.0.0.1:{self.server_port}"
        self.update(job, "ready", sections=[f"{origin}/media/{job}/{section.name}" for section in sections])

    def update(self, job, status, **fields):
        with self.lock:
            self.jobs[job].update(status=status, **fields)

    def server_close(self):
        super().server_close()
        self.worker.shutdown(cancel_futures=True)


class Handler(BaseHTTPRequestHandler):
    def origin_allowed(self):
        port = self.server.server_port
        origin = self.headers.get("Origin")
        return (
            self.headers.get("Host") in {f"127.0.0.1:{port}", f"localhost:{port}"}
            and (origin in {None, "null"} or LOOPBACK_ORIGIN.fullmatch(origin) is not None)
        )

    def cors(self):
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "null")
        self.send_header("Vary", "Origin")

    def send_json(self, data, code=200):
        encoded = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        if self.origin_allowed():
            self.cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_OPTIONS(self):
        if not self.origin_allowed():
            self.send_json({"error": "只允许本机文件页面"}, 403)
            return
        self.send_response(204)
        self.cors()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Range")
        if self.headers.get("Access-Control-Request-Private-Network") == "true":
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.end_headers()

    def do_POST(self):
        if not self.origin_allowed():
            self.send_json({"error": "只允许本机文件页面"}, 403)
            return
        if urlparse(self.path).path != "/render":
            self.send_json({"error": "找不到此接口"}, 404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= 16384:
                raise ValueError("输入过长或为空")
            self.connection.settimeout(5)
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict) or "module" not in data or not isinstance(data.get("input"), str):
                raise ValueError("请提供模块、初始数据和操作序列")
            module = data["module"]
            steps = build_trace(module, input_value=data["input"], operations=data.get("ops", ""))
        except (ValueError, TimeoutError) as error:
            self.send_json({"error": str(error)}, 400)
            return
        except Exception as error:
            self.send_json({"error": str(error).splitlines()[0]}, 400)
            return
        job = self.server.start_render(module, steps)
        if job:
            self.send_json({"job": job, "status": "queued"}, 202)
        else:
            self.send_json({"error": "渲染队列已满，请稍后再试"}, 429)

    def do_GET(self):
        if not self.origin_allowed():
            self.send_json({"error": "只允许本机文件页面"}, 403)
            return
        path = urlparse(self.path).path
        if path == "/health":
            self.send_json({"status": "ready"})
            return
        if match := JOB_PATH.fullmatch(path):
            with self.server.lock:
                state = self.server.jobs.get(match.group(1), {}).copy()
            self.send_json(state or {"error": "渲染任务已过期"}, 200 if state else 404)
            return
        if match := VIDEO_PATH.fullmatch(path):
            file = MEDIA / match.group(1) / match.group(2)
            if file.is_file():
                self.send_video(file)
                return
        self.send_json({"error": "找不到此资源"}, 404)

    def send_video(self, file: Path):
        size = file.stat().st_size
        start, stop = 0, size - 1
        header = self.headers.get("Range")
        if header:
            match = RANGE.fullmatch(header)
            if not match or not any(match.groups()):
                self.send_empty_range(size)
                return
            first, last = match.groups()
            if first:
                start = int(first)
                stop = min(stop, int(last)) if last else stop
            else:
                start = max(0, size - int(last))
            if start > stop:
                self.send_empty_range(size)
                return

        self.send_response(206 if header else 200)
        self.cors()
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        if header:
            self.send_header("Content-Range", f"bytes {start}-{stop}/{size}")
        self.send_header("Content-Length", str(stop - start + 1))
        self.end_headers()
        try:
            with file.open("rb") as video:
                video.seek(start)
                self.wfile.write(video.read(stop - start + 1))
        except (BrokenPipeError, ConnectionResetError):
            pass

    def send_empty_range(self, size):
        self.send_response(416)
        self.cors()
        self.send_header("Content-Range", f"bytes */{size}")
        self.send_header("Content-Length", "0")
        self.end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if not shutil.which("ffmpeg"):
        parser.error("ffmpeg is required on PATH")
    with Bridge(args.port) as bridge:
        print(f"Manim bridge http://127.0.0.1:{bridge.server_port}", flush=True)
        try:
            bridge.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
