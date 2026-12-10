"""Read editorial and blackboard steps from the offline algorithm engine."""

from pathlib import Path

from py_mini_racer import MiniRacer


ASSETS = Path(__file__).resolve().parents[1] / "visualizers" / "assets"
MODULES = (
    "00-intro",
    "01-build",
    "02-point-ops",
    "03-range-query",
    "04-lazy-range",
    "05-dynamic-sparse",
    "06-persistent-3d",
    "07-permanent-tag",
    "08-tree-of-trees",
    "09-lichao",
)


def build_trace(module, *, preset=1, input_value=None, operations=""):
    if module not in MODULES:
        raise ValueError("无效的可视化模块")
    if input_value is not None and not isinstance(input_value, str):
        raise ValueError("初始数据必须为文本")
    if not isinstance(operations, str):
        raise ValueError("操作序列必须为文本")

    with MiniRacer() as js:
        for script in ("viz-model.js", "viz-diagram.js"):
            js.eval((ASSETS / script).read_text(encoding="utf-8"))
        js.eval("""
            function renderTrace(id, preset, inputValue, operations) {
                if (inputValue === null) {
                    const example = VizModel.modules[id].presets[preset - 1];
                    if (!example) throw new Error('无此预设');
                    ({input: inputValue, ops: operations} = example);
                }
                return VizModel.trace(id, inputValue, operations).map(step => {
                    if (id === '06-persistent-3d') return step;
                    return {
                        title: step.title,
                        detail: step.detail,
                        diagram: VizDiagram.scene(id, step, true),
                    };
                });
            }
        """)
        return js.call("renderTrace", module, preset, input_value, operations, timeout_sec=15)
