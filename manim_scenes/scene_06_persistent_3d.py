"""A fixed annotation rail beside a true three-dimensional path-copying scene."""

import numpy as np
from manim import (
    DEGREES,
    DashedLine,
    Dot3D,
    Line,
    Polygon,
    RoundedRectangle,
    ThreeDScene,
    VGroup,
    linear,
)

from common import BOARD, BLUE, GREEN, MUTED, PURPLE, RED, TEAL, WHITE, YELLOW, label, scene_steps


LEVEL_COLORS = (BLUE, GREEN, RED, YELLOW, PURPLE)


def color_of(version):
    return MUTED if version == 0 else LEVEL_COLORS[(version - 1) % len(LEVEL_COLORS)]


class Persistent3D(ThreeDScene):
    def construct(self):
        self.camera.background_color = BOARD
        self.set_camera_orientation(phi=63 * DEGREES, theta=-55 * DEGREES, zoom=1.05)
        for index, step in enumerate(scene_steps("06-persistent-3d")):
            self.next_section(f"step-{index:02d}")
            self.clear()
            roots = step["roots"]
            current = len(roots) - 1
            domain = step["domain"]
            pair = step.get("pair", [max(0, current - 1), current])
            spacing = min(0.9, 4.6 / max(current, 1))
            levels = domain.bit_length() - 1
            geometry, values = VGroup(), []

            def altitude(version):
                return (version - current / 2) * spacing

            def where(node):
                progress = ((node["l"] + node["r"]) / 2 - 1) / (domain - 1)
                depth = node["h"].bit_length() - 1
                return np.array([progress * 5.5 - 3.45, 1.42 - 3.0 * depth / levels, altitude(node["version"])])

            for version in range(len(roots)):
                z = altitude(version)
                color = color_of(version)
                corners = [[x, y, z] for x, y in [(-3.95, -2.02), (2.62, -2.02), (2.62, 1.87), (-3.95, 1.87)]]
                geometry.add(Polygon(*corners, fill_color=color, fill_opacity=0.09, stroke_color=color,
                                     stroke_width=1.4, stroke_opacity=0.65 if version in pair else 0.33))
                for x in np.linspace(-3.95, 2.62, 9)[1:-1]:
                    geometry.add(Line([x, -2.02, z], [x, 1.87, z], stroke_color=color, stroke_opacity=0.18, stroke_width=0.65))
                for y in (-1.05, -0.08, 0.9):
                    geometry.add(Line([-3.95, y, z], [2.62, y, z], stroke_color=color, stroke_opacity=0.18, stroke_width=0.65))

            placed = set()

            def visit(node):
                if not node:
                    return
                version = node["version"]
                key = (version, node["h"])
                if key in placed:
                    return
                placed.add(key)
                start = where(node)
                color = color_of(version)
                for child in (node.get("left"), node.get("right")):
                    if not child:
                        continue
                    if child["version"] == version:
                        edge = Line(start, where(child), stroke_color=color, stroke_width=2.7 if version == current else 1.25)
                    else:
                        edge = DashedLine(start, where(child), dash_length=0.10, stroke_color=TEAL, stroke_width=1.65, stroke_opacity=0.75)
                    geometry.add(edge)
                    visit(child)
                latest = version == current and version != 0
                geometry.add(Dot3D(start, radius=0.12 if latest else 0.085, color=color, resolution=(7, 7)))
                value = label(node["sum"], WHITE if latest else color, height=0.145)
                values.append(value.move_to(start + [0, 0, 0.21]))

            for root in roots:
                visit(root)
            self.add(geometry)
            self.add_fixed_orientation_mobjects(*values)
            hud = self.hud(step, roots, pair)
            self.add_fixed_in_frame_mobjects(*hud)
            self.move_camera(
                phi=(63 + 2.0 * np.sin(index * 0.3)) * DEGREES,
                theta=(-55 + 7.0 * np.sin((index + 1) * 0.31)) * DEGREES,
                rate_func=linear, run_time=0.37,
            )
            self.wait(0.2)
            self.remove_fixed_orientation_mobjects(*values)
            self.remove_fixed_in_frame_mobjects(*hud)

    def hud(self, step, roots, pair):
        """Reserve a fixed screen-space rail so layer labels stay readable."""
        shown = list(range(len(roots)))
        if len(shown) > 12:
            shown = [0, *range(len(roots) - 11, len(roots))]
        labels = []
        for offset, version in enumerate(reversed(shown)):
            y = 2.43 - 0.39 * offset
            color = color_of(version)
            chip = RoundedRectangle(
                width=1.23, height=0.33, corner_radius=0.04,
                fill_color=BOARD, fill_opacity=0.96, stroke_color=color, stroke_width=1.2,
            ).move_to([5.53, y, 0])
            text = label(f"rt[{version}]", color, 0.16, "BOLD" if version in pair else "NORMAL").move_to(chip)
            labels.extend([chip, text])
        old, new = pair
        older = roots[old]["sum"] if roots[old] else 0
        newer = roots[new]["sum"] if roots[new] else 0
        interval = step.get("range")
        title = f"版本差分 [{interval[0]}, {interval[1]}]" if interval else "版本差分"
        formula = step.get("formula", f"{newer} − {older} = {newer - older}")
        equation = label(formula, TEAL, 0.23)
        if equation.width > 3:
            equation.scale_to_fit_width(3)
        full_copy = step.get("fullCopy", 0)
        allocated = step.get("allocated", 0)
        savings = round(100 * (1 - allocated / full_copy)) if full_copy else 0
        notes = [
            ("实线  新链", color_of(len(roots) - 1)),
            ("虚线  复用", TEAL),
            (f"分配 {allocated}  /  节省 {savings}%", MUTED),
        ]
        x = -6.53
        for wording, color in notes:
            note = label(wording, color, 0.19)
            labels.append(note.move_to([x + note.width / 2, -3.39, 0]))
            x += note.width + 0.47
        labels.extend([
            label(title, MUTED, 0.21, "BOLD").move_to([5.03, -2.77, 0]),
            equation.move_to([5.03, -3.13, 0]),
        ])
        return labels
