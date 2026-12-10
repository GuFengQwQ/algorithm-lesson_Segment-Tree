from manim import Transform

from common import BLUE, YELLOW, SectionScene


def candidate_geometry(mark):
    if mark["stroke"] not in {BLUE, YELLOW} or mark.get("opacity") != 1 or mark.get("dash"):
        return None
    if mark["type"] == "line":
        return ("line", mark["x1"], mark["y1"], mark["x2"], mark["y2"])
    if mark["type"] == "circle":
        return ("circle", mark["x"], mark["y"], mark["r"])
    return None


class LiChao(SectionScene):
    module = "09-lichao"
    effect = "create"

    def animate_step(self, step, diagram, previous, focus, color):
        if step["title"].startswith("swap"):
            old = {key: mark for mark in previous if "stroke" in mark and (key := candidate_geometry(mark))}
            swaps = []
            for mark, shape in diagram.shapes:
                if "stroke" not in mark or not (key := candidate_geometry(mark)):
                    continue
                before = old.get(key)
                if before and before["stroke"] != mark["stroke"]:
                    swaps.append((diagram.make_mark(before), shape))
            if swaps:
                self.remove(*(after for _, after in swaps))
                self.add(*(before for before, _ in swaps))
                self.play(*(Transform(before, after) for before, after in swaps), run_time=0.29)
                self.remove(*(before for before, _ in swaps))
                self.add(*(after for _, after in swaps))
                self.wait(0.21)
                return
        super().animate_step(step, diagram, previous, focus, color)
