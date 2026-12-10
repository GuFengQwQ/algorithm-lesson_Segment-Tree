"""Pango text, vector diagrams, and section playback for Manim Community."""

from functools import lru_cache
import json
import os
from pathlib import Path

import manimpango
import numpy as np
from manim import (
    Circle,
    Circumscribe,
    Create,
    DashedVMobject,
    FadeIn,
    Indicate,
    Line,
    Polygon,
    Rectangle,
    Scene,
    Text,
    VGroup,
    config,
)

from viz_trace import build_trace


BOARD = "#0E1117"
BLUE = "#58C4DD"
YELLOW = "#F7C948"
GREEN = "#83C167"
RED = "#FC6255"
TEAL = "#5CD0B3"
PURPLE = "#9A72AC"
WHITE = "#ECEFF4"
MUTED = "#9DAFC4"
GRID = "#263241"
SEMANTIC = {BLUE, YELLOW, GREEN, RED, TEAL, PURPLE}


@lru_cache
def choose_font():
    available = set(manimpango.list_fonts())
    return next(
        (font for font in ("Microsoft YaHei UI", "Noto Sans SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei")
         if font in available),
        "sans-serif",
    )


@lru_cache(maxsize=1024)
def pango_text(value, color, weight):
    return Text(value, font=choose_font(), color=color, weight=weight)


def label(value, color=WHITE, height=0.2, weight="NORMAL"):
    # An ink-height reference keeps punctuation and numerals proportional.
    reference = pango_text("线", WHITE, "NORMAL").height
    text = pango_text(str(value), color, weight).copy()
    return text.scale(height / reference)


def scene_steps(module):
    path = os.environ.get("STVIZ_SCENE_DATA")
    if path:
        return json.loads(Path(path).read_text(encoding="utf-8"))["steps"]
    return build_trace(module)


class Diagram:
    """Map CSS pixel coordinates to the Manim frame with the aspect ratio intact."""

    def __init__(self, scene):
        self.width = scene["width"]
        self.height = scene["height"]
        self.scale = min(config.frame_width / self.width, config.frame_height / self.height)
        self.shapes = [
            (mark, shape) for mark in scene["marks"]
            if (shape := self.make_mark(mark)) is not None
        ]

    def point(self, x, y):
        return np.array([(x - self.width / 2) * self.scale, (self.height / 2 - y) * self.scale, 0.0])

    def length(self, pixels):
        return pixels * self.scale

    def make_mark(self, mark):
        kind = mark["type"]
        opacity = mark.get("opacity", 1)
        fill = mark.get("fill")
        stroke = mark.get("stroke")
        if kind == "text":
            if not str(mark["text"]).strip():
                return None
            weight = "BOLD" if str(mark.get("weight", 400)) in {"bold", "600", "650", "700", "750", "800"} else "NORMAL"
            text = label(mark["text"], fill or WHITE, self.length(mark["size"] * 0.76), weight)
            anchor = mark.get("anchor", "middle")
            offset = {"start": text.width / 2, "middle": 0, "end": -text.width / 2}[anchor]
            return text.move_to(self.point(mark["x"], mark["y"]) + [offset, 0, 0]).set_opacity(opacity)

        style = dict(
            fill_color=fill if fill and fill != "none" else WHITE,
            fill_opacity=opacity * mark.get("fillOpacity", 1) if fill and fill != "none" else 0,
            stroke_color=stroke if stroke and stroke != "none" else WHITE,
            stroke_opacity=opacity * mark.get("strokeOpacity", 1) if stroke and stroke != "none" else 0,
            stroke_width=mark.get("width", 1) * 1.4,
        )
        if kind == "line":
            a = self.point(mark["x1"], mark["y1"])
            b = self.point(mark["x2"], mark["y2"])
            if np.allclose(a, b):
                return None
            shape = Line(a, b, **style)
        elif kind == "circle":
            if mark["r"] <= 0:
                return None
            shape = Circle(radius=self.length(mark["r"]), **style).move_to(self.point(mark["x"], mark["y"]))
        elif kind == "rect":
            if mark["w"] <= 0 or mark["h"] <= 0:
                return None
            shape = Rectangle(width=self.length(mark["w"]), height=self.length(mark["h"]), **style)
            shape.move_to(self.point(mark["x"] + mark["w"] / 2, mark["y"] + mark["h"] / 2))
        elif kind == "poly":
            shape = Polygon(*(self.point(*point) for point in mark["points"]), **style)
        else:
            raise ValueError(f"不支持的图形元素 {kind!r}")

        if mark.get("dash"):
            perimeter = max(shape.width, shape.height)
            outline = DashedVMobject(shape.copy().set_fill(opacity=0), num_dashes=max(3, min(80, round(perimeter * 15))))
            if style["fill_opacity"]:
                return VGroup(shape.set_stroke(opacity=0), outline)
            return outline
        return shape

    def grid(self):
        style = dict(stroke_color=GRID, stroke_width=0.55, stroke_opacity=0.45)
        return VGroup(
            *(Line(self.point(x, 0), self.point(x, self.height), **style) for x in range(20, self.width, 40)),
            *(Line(self.point(0, y), self.point(self.width, y), **style) for y in range(10, self.height, 40)),
        )

    def emphasis(self, previous):
        candidates = [
            (mark, shape) for mark, shape in self.shapes
            if mark not in previous
            and (mark.get("stroke") in SEMANTIC or mark.get("fill") in SEMANTIC)
            and mark.get("opacity", 1) >= 0.7
        ]
        for kind in ("circle", "rect", "line", "text"):
            for mark, shape in reversed(candidates):
                if mark["type"] == kind:
                    return shape, mark.get("stroke") or mark["fill"]
        return None, None


class SectionScene(Scene):
    """Animate the change being discussed and leave time to read each state."""

    module = ""
    effect = "indicate"

    def construct(self):
        self.camera.background_color = BOARD
        previous = []
        for index, step in enumerate(scene_steps(self.module)):
            self.next_section(f"step-{index:02d}")
            self.clear()
            diagram = Diagram(step["diagram"])
            focus, color = diagram.emphasis(previous)
            self.add(diagram.grid(), *(shape for _, shape in diagram.shapes))
            self.animate_step(step, diagram, previous, focus, color)
            previous = step["diagram"]["marks"]

    def animate_step(self, step, diagram, previous, focus, color):
        if focus is None:
            self.wait(0.45)
            return
        if self.effect == "create" and focus.has_points():
            animation = Create(focus)
        elif self.effect == "fade":
            # Keep the fill in diagram order so later labels remain above it.
            animation = FadeIn(focus)
        elif self.effect == "surround":
            animation = Circumscribe(focus, color=color, buff=0.07, stroke_width=2, fade_out=True)
        else:
            animation = Indicate(focus, color=color, scale_factor=1.08)
        self.play(animation, run_time=0.25)
        self.wait(0.25)
