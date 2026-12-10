from manim import Flash

from common import GREEN, SectionScene


class PointOperations(SectionScene):
    module = "02-point-ops"

    def animate_step(self, step, diagram, previous, focus, color):
        if step["title"] == "更新叶子" and focus is not None:
            self.play(Flash(focus.get_center(), color=GREEN, flash_radius=0.37, line_length=0.13), run_time=0.25)
            self.wait(0.25)
            return
        super().animate_step(step, diagram, previous, focus, color)
