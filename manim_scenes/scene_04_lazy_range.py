from manim import Arrow, GrowArrow

from common import YELLOW, SectionScene


class LazyRange(SectionScene):
    module = "04-lazy-range"
    effect = "fade"

    def animate_step(self, step, diagram, previous, focus, color):
        if step["title"].startswith("pushdown"):
            edges = [
                shape
                for mark, shape in diagram.shapes
                if mark["type"] == "line" and mark["stroke"] == YELLOW and not mark["dash"]
                and mark not in previous
            ]
            if edges:
                arrows = [
                    Arrow(edge.get_start(), edge.get_end(), buff=0, color=YELLOW, stroke_width=3.1, tip_length=0.14)
                    for edge in edges
                ]
                self.remove(*edges)
                self.play(*(GrowArrow(arrow) for arrow in arrows), run_time=0.29)
                self.remove(*arrows)
                self.add(*edges)
                self.wait(0.21)
                return
        super().animate_step(step, diagram, previous, focus, color)
