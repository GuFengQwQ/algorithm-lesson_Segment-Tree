"""Package the visualizers as standalone HTML files in the repository's dist/."""

import base64
from pathlib import Path
import re
from tempfile import TemporaryDirectory


SOURCE = Path(__file__).resolve().parent
DIST = SOURCE.parent / "dist"
SCRIPT = re.compile(
    r'^[ \t]*<script( defer)? src="\./(assets/[\w.-]+\.js)"></script>\n',
    re.MULTILINE,
)
STYLESHEET = re.compile(r'<link rel="stylesheet" href="\./(assets/[\w.-]+\.css)">')
SCREENSHOT = re.compile(r'(<img src=")\./(screenshots/[\w.-]+\.png)(")')
ASSET_REFERENCE = re.compile(r"\./(?:assets|screenshots)/")


def inline_text(tag, relative_path):
    content = (SOURCE / relative_path).read_text(encoding="utf-8")
    # Escape raw-text end tags before the HTML parser can see them.
    content = re.sub(rf"</{tag}", lambda match: r"<\/" + match[0][2:], content, flags=re.I)
    return f"<{tag}>\n{content}\n</{tag}>"


def render(page):
    deferred = []

    def inline_script(match):
        script = "  " + inline_text("script", match[2]) + "\n"
        if match[1]:
            deferred.append(script)
            return ""
        return script

    def inline_screenshot(match):
        encoded = base64.b64encode((SOURCE / match[2]).read_bytes()).decode("ascii")
        return f"{match[1]}data:image/png;base64,{encoded}{match[3]}"

    html = page.read_text(encoding="utf-8")
    html = SCREENSHOT.sub(inline_screenshot, html)
    html = SCRIPT.sub(inline_script, html)
    html = STYLESHEET.sub(lambda match: inline_text("style", match[1]), html)
    body, closing_tag, tail = html.rpartition("</body>")
    if not closing_tag or ASSET_REFERENCE.search(html):
        raise ValueError(f"{page.name}: unsupported markup or remaining asset reference")
    return body + "".join(deferred) + closing_tag + tail


def main():
    modules = sorted(SOURCE.glob("[0-9][0-9]-*.html"))
    if [page.name[:2] for page in modules] != [f"{i:02d}" for i in range(1, 10)]:
        raise SystemExit("Expected one visualizer HTML file per chapter, 01 through 09.")
    pages = [*modules, SOURCE / "index.html"]
    names = {page.name for page in pages}
    DIST.mkdir(exist_ok=True)
    if DIST.resolve() != DIST:
        raise SystemExit("dist/ must be a directory inside the repository.")
    unexpected = [entry.name for entry in DIST.iterdir()
                  if entry.name not in names or entry.is_symlink() or not entry.is_file()]
    if unexpected:
        raise SystemExit("Unexpected entries in dist/: " + ", ".join(sorted(unexpected)))

    # Prepare all pages before replacing any files from an earlier build.
    with TemporaryDirectory(prefix=".visualizers-dist-", dir=DIST.parent) as staging:
        staged = Path(staging)
        for page in pages:
            (staged / page.name).write_text(render(page), encoding="utf-8", newline="\n")
        for page in pages:
            output = staged / page.name
            size = output.stat().st_size
            output.replace(DIST / page.name)
            print(f"dist/{page.name}  {size:,} bytes")


if __name__ == "__main__":
    main()
