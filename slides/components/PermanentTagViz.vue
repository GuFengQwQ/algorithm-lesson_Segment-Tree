<script setup lang="ts">
import { computed, ref } from 'vue'

type Interval = { l: number; r: number }
type Cell = { val: number; tag: number }
type Action = { id: number; phase: 'change' | 'query'; len: number; full: boolean; effect: number; cells: Cell[] }
const nodes = [
  { l: 1, r: 4, x: 245, y: 32 }, { l: 1, r: 2, x: 123, y: 103 }, { l: 3, r: 4, x: 367, y: 103 },
  { l: 1, r: 1, x: 53, y: 173 }, { l: 2, r: 2, x: 177, y: 173 },
  { l: 3, r: 3, x: 313, y: 173 }, { l: 4, r: 4, x: 437, y: 173 },
]
const interval = (node: Interval) => '[' + node.l + ',' + node.r + ']'
const mode = ref<'basic' | 'full'>('basic')
const step = ref(0)
function choose(next: 'basic' | 'full') { mode.value = next; step.value = 0 }
const demo = computed(() => {
  const full = mode.value === 'full'
  const modified = full ? { l: 2, r: 4 } : { l: 1, r: 3 }
  const requested = full ? { l: 1, r: 3 } : { l: 2, r: 2 }
  const delta = full ? 3 : 5
  const overlap = (a: Interval, b: Interval) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) + 1)
  const cells = nodes.map(() => ({ val: 0, tag: 0 }))
  const snapshot = () => cells.map(cell => ({ ...cell }))
  const initial = snapshot()
  const actions: Action[] = []
  function update(id: number) {
    const node = nodes[id], cell = cells[id]
    const len = overlap(node, modified)
    if (len === 0) return
    const covered = len === node.r - node.l + 1
    if (full) cell.val += len * delta
    if (covered) cell.tag += delta
    if (full) actions.push({ id, phase: 'change', len, full: covered, effect: len * delta, cells: snapshot() })
    if (!covered) {
      update(id * 2 + 1)
      update(id * 2 + 2)
    }
  }
  function query(id: number): number {
    const node = nodes[id], cell = cells[id]
    const len = overlap(node, requested)
    if (len === 0) return 0
    const covered = len === node.r - node.l + 1
    const effect = full && covered ? cell.val : len * cell.tag
    actions.push({ id, phase: 'query', len, full: covered, effect, cells: snapshot() })
    if (covered) return effect
    return effect + query(id * 2 + 1) + query(id * 2 + 2)
  }
  update(0)
  const changed = snapshot()
  const answer = query(0)
  const queryActions = actions.filter(action => action.phase === 'query')
  return { modified, requested, delta, initial, changed, actions, answer, queryActions }
})
const max = computed(() => mode.value === 'basic' ? 5 : demo.value.actions.length + 1)
const frame = computed(() => {
  if (step.value === 0) return { cells: demo.value.initial, action: undefined }
  if (mode.value === 'basic') return { cells: demo.value.changed, action: demo.value.actions[step.value - 2] }
  return { cells: (demo.value.actions[step.value - 1] ?? demo.value.actions.at(-1))!.cells, action: demo.value.actions[step.value - 1] }
})
const viewedRange = computed(() => frame.value.action?.phase === 'query' ? demo.value.requested : demo.value.modified)
const explanation = computed(() => {
  const a = frame.value.action
  if (step.value === 0) return '所有节点初值为 0。按「下一步」执行修改。'
  if (step.value === max.value) return '答案：' + demo.value.queryActions.map(action => action.effect).join(' + ') + ' = ' + demo.value.answer
  if (!a) return '[1,2]、[3,3] 完全覆盖，分别留下 tag = +5。'
  const label = interval(nodes[a.id])
  if (mode.value === 'basic') return label + ' 在查询路径上：累加 tag = ' + a.effect
  if (a.phase === 'change') return label + '：val += ' + a.len + ' × 3 = ' + a.effect + (a.full ? '；完全覆盖，tag += 3' : '')
  return label + (a.full ? '：完全覆盖，返回 val = ' : '：部分相交，加入 len × tag = ') + a.effect
})
function nodeTone(id: number) {
  const a = frame.value.action
  if (a?.id === id) return a.phase === 'query' && a.full ? 'green' : 'blue'
  if (frame.value.cells[id].tag) return 'amber'
  return 'neutral'
}
function onPath(id: number) {
  if (mode.value === 'full') return frame.value.action?.phase === 'query' && frame.value.action.id === id
  const visited = demo.value.queryActions.slice(0, Math.max(0, step.value - 1))
  return visited.some(action => action.id === id)
}
function beginPointQuery() {
  if (step.value >= 1) step.value = 2
}
</script>

<template>
  <section class="viz permanent" @keydown.stop>
    <div class="toolbar">
      <button :aria-pressed="mode === 'basic'" @pointerdown.stop @click.stop="choose('basic')">基础版（区间改 + 单点查）</button>
      <button :aria-pressed="mode === 'full'" @pointerdown.stop @click.stop="choose('full')">满血版（区间改 + 区间查）</button>
      <div class="step-controls">
        <button :disabled="step === 0" @pointerdown.stop @click.stop="step--">上一步</button>
        <button :disabled="step === max" @pointerdown.stop @click.stop="step++">下一步</button>
        <button @pointerdown.stop @click.stop="step = 0">重置</button>
        <span class="mono">{{ step }} / {{ max }}</span>
      </div>
    </div>
    <div class="permanent-grid">
      <svg viewBox="0 0 490 207" role="img" aria-label="永久标记树，蓝色当前访问节点，琥珀色永久标记">
        <line v-for="(node, i) in nodes.slice(1)" :key="'l' + i" :x1="nodes[i >> 1].x" :y1="nodes[i >> 1].y"
          :x2="node.x" :y2="node.y" :class="['diagram-line', onPath(i + 1) ? 'tone-blue' : '']" />
        <g v-for="(node, i) in nodes" :key="i" :transform="'translate(' + node.x + ',' + node.y + ')'"
          :class="['tone-' + nodeTone(i), { 'point-leaf': mode === 'basic' && i === 4 && step >= 1 }]"
          :role="mode === 'basic' && i === 4 && step >= 1 ? 'button' : undefined"
          :tabindex="mode === 'basic' && i === 4 && step >= 1 ? 0 : undefined"
          :aria-label="mode === 'basic' && i === 4 && step >= 1 ? '查询叶子 pos = 2' : undefined"
          @pointerdown.stop @click.stop="mode === 'basic' && i === 4 && beginPointQuery()"
          @keydown.enter.stop.prevent="mode === 'basic' && i === 4 && beginPointQuery()"
          @keydown.space.stop.prevent="mode === 'basic' && i === 4 && beginPointQuery()">
          <rect x="-48" y="-20" width="96" height="40" rx="4" class="diagram-node" />
          <text text-anchor="middle" y="-4" class="diagram-copy">{{ interval(node) }}</text>
          <text v-if="mode === 'full'" x="-24" y="12" text-anchor="middle" class="val-label">val {{ frame.cells[i].val }}</text>
          <text :x="mode === 'full' ? 24 : 0" y="12" text-anchor="middle" class="permanent-tag">tag {{ frame.cells[i].tag }}</text>
        </g>
      </svg>
      <aside class="stack">
        <div class="mini-case">
          <span class="badge tone-amber">修改</span> <b class="mono">{{ interval(demo.modified) }} += {{ demo.delta }}</b>
          <span class="badge tone-green">查询</span> <b class="mono">{{ mode === 'basic' ? 'pos = 2' : interval(demo.requested) }}</b>
        </div>
        <div v-if="mode === 'full'" class="overlap-panel">
          <h3>当前节点 × 操作区间</h3>
          <div class="overlap-row">
            <span v-for="x in 4" :key="x" :class="{
              'overlap-active': frame.action && x >= nodes[frame.action.id].l && x <= nodes[frame.action.id].r && x >= viewedRange.l && x <= viewedRange.r,
              'overlap-range': x >= viewedRange.l && x <= viewedRange.r,
            }">{{ x }}</span>
          </div>
          <div class="mono">len = {{ frame.action?.len ?? '—' }}</div>
        </div>
        <div v-else class="panel mini">
          <strong>从根沿路径取标记</strong><br />
          [1,4] → [1,2] → [2,2]。完成修改后可点击叶子 [2,2] 开始查询。
        </div>
        <div :class="['viz-status', step === max ? 'tone-green' : 'tone-blue']" data-viz-status>{{ explanation }}</div>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.permanent-grid { display: grid; grid-template-columns: 1.7fr 1fr; gap: 15px; align-items: center; }
.permanent svg { height: 220px; }
.step-controls { margin-left: auto; display: flex; align-items: center; gap: 5px; }
.point-leaf { cursor: pointer; }
.point-leaf .diagram-node { stroke: var(--cobalt); }
.point-leaf:focus-visible { outline: 2px solid var(--cobalt); }
.val-label { fill: var(--emerald); font-size: 11px; }
.permanent-tag { fill: var(--amber); font-size: 11px; }
.mini-case { display: grid; grid-template-columns: min-content 1fr; align-items: center; gap: 4px 8px; }
.overlap-panel { border: 1px solid var(--border-subtle); padding: 6px 8px; border-radius: 4px; }
.overlap-row { display: grid; grid-template-columns: repeat(4,1fr); gap: 3px; margin: 4px 0; }
.overlap-row span { text-align: center; border: 1px solid var(--border-subtle); color: var(--ink-muted); background: var(--bg-code); font: 10px/19px var(--mono-font); }
.overlap-row .overlap-range { border-color: var(--cobalt-border); background: var(--cobalt-bg); color: var(--cobalt); }
.overlap-row .overlap-active { border-color: var(--emerald-border); background: var(--emerald-bg); color: var(--emerald); font-weight: 800; }
</style>
