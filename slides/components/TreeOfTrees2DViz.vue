<script setup lang="ts">
import { computed, ref } from 'vue'

const cases = [
  { label: '中间矩形', x: [2, 3], y: [1, 3] },
  { label: '全宽下半', x: [1, 4], y: [1, 2] },
  { label: '右上角', x: [3, 4], y: [3, 4] },
]
const intervals = [[1, 4], [1, 2], [3, 4], [1, 1], [2, 2], [3, 3], [4, 4]]
const geometry = [[51, 23], [28, 69], [75, 69], [12, 116], [38, 116], [65, 116], [91, 116]]
const preset = ref(0)
const querying = ref(false)
const chosen = ref(1)
const rectangle = computed(() => cases[preset.value])
const delta = 2
const range = (id: number) => '[' + intervals[id].join(',') + ']'
const intersection = (a: number[], b: number[]) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]) + 1)
const length = (a: number[]) => a[1] - a[0] + 1
const outer = computed(() => {
  const touched = new Map<number, { len: number; full: boolean }>()
  function update(id: number) {
    const len = intersection(intervals[id], rectangle.value.x)
    if (len === 0) return
    const full = len === length(intervals[id])
    touched.set(id, { len, full })
    if (!full) {
      update(id * 2 + 1)
      update(id * 2 + 2)
    }
  }
  update(0)
  return touched
})
function selectCase(index: number) {
  preset.value = index
  querying.value = false
  chosen.value = [...outer.value].find(([, value]) => value.full)?.[0] ?? 0
}
function inner(weight: number) {
  const values: (number | null)[] = Array(7).fill(null)
  if (!weight) return values
  function write(id: number) {
    const current = intervals[id]
    const len = intersection(current, rectangle.value.y)
    if (!len) return
    values[id] = len * weight
    if (len !== length(current)) {
      write(id * 2 + 1)
      write(id * 2 + 2)
    }
  }
  write(0)
  return values
}
const selected = computed(() => outer.value.get(chosen.value))
const innerTrees = computed(() => [
  { name: 'val 树', tone: 'green', values: inner(delta * (selected.value?.len ?? 0)) },
  { name: 'tag 树', tone: 'amber', values: inner(selected.value?.full ? delta : 0) },
])
const covered = (x: number, y: number) => x >= rectangle.value.x[0] && x <= rectangle.value.x[1] &&
  y >= rectangle.value.y[0] && y <= rectangle.value.y[1]
</script>

<template>
  <section class="viz nested" @keydown.stop>
    <div class="toolbar">
      <button v-for="(item, i) in cases" :key="item.label" :aria-pressed="preset === i"
        @pointerdown.stop @click.stop="selectCase(i)">{{ item.label }}</button>
      <button :aria-pressed="querying" @pointerdown.stop @click.stop="querying = !querying">查询矩形</button>
    </div>
    <div class="nested-grid">
      <div>
        <h3>二维矩形</h3>
        <div class="grid-scene" aria-label="矩形修改覆盖的坐标格">
          <template v-for="y in [4,3,2,1]" :key="y">
            <i class="axis">{{ y }}</i>
            <i v-for="x in 4" :key="y + ':' + x" :class="{ covered: covered(x,y) }">{{ covered(x,y) ? '+2' : '·' }}</i>
          </template>
          <i class="axis">X</i><i v-for="x in 4" :key="'x' + x" class="axis">{{ x }}</i>
        </div>
        <div class="mini muted">X ∈ [{{ rectangle.x.join(',') }}]<br />Y ∈ [{{ rectangle.y.join(',') }}]</div>
      </div>
      <div>
        <h3>外层 X 树</h3>
        <div class="outer-tree">
          <svg viewBox="0 0 103 140" aria-hidden="true">
            <line v-for="([x,y], i) in geometry.slice(1)" :key="i" :x1="geometry[i >> 1][0]"
              :y1="geometry[i >> 1][1]" :x2="x" :y2="y" class="diagram-line tone-neutral" />
          </svg>
          <button v-for="([x,y], i) in geometry" :key="i"
            :style="{ left: (100 * x / 103) + '%', top: y + 'px' }"
            :aria-pressed="chosen === i" :class="outer.get(i)?.full ? 'full' : outer.has(i) ? 'partial' : ''"
            @pointerdown.stop @click.stop="chosen = i">{{ range(i) }}</button>
        </div>
      </div>
      <div>
        <div v-for="tree in innerTrees" :key="tree.name" :class="['y-tree', 'tone-' + tree.tone]">
          <h3>{{ tree.name }} · Y</h3>
          <svg viewBox="0 0 103 70" role="img" :aria-label="tree.name + ' 的动态开点，圆内为值'">
            <line v-for="([x,y], i) in geometry.slice(1)" :key="i" :x1="geometry[i >> 1][0]" :y1="geometry[i >> 1][1] / 2"
              :x2="x" :y2="y / 2" :class="['diagram-line', { off: tree.values[i+1] === null }]" />
            <g v-for="([x,y], i) in geometry" :key="i" :transform="'translate(' + x + ',' + y/2 + ')'">
              <circle r="8.5" :class="['diagram-node', { off: tree.values[i] === null }]" />
              <text text-anchor="middle" y="2.8">{{ tree.values[i] ?? '—' }}</text>
            </g>
          </svg>
        </div>
      </div>
    </div>
    <div class="viz-status" data-inner-status>
      <strong>{{ range(chosen) }}</strong>
      <template v-if="selected && querying">
        · 矩形和 = {{ delta * length(rectangle.x) * length(rectangle.y) }}
        · 本节点{{ selected.full ? '读取 val 树' : '读取 tag 树 × lenₓ' }}
      </template>
      <template v-else-if="selected">
        · lenₓ = {{ selected.len }} · val += {{ delta }} × {{ selected.len }}<span v-if="selected.full"> · tag += {{ delta }}</span>
      </template>
      <template v-else> · 本次无需访问，两棵内树均为空。</template>
    </div>
    <div class="legend"><span class="tone-blue">相交</span><span class="tone-green">覆盖</span><span class="tone-neutral">— 未开点</span></div>
  </section>
</template>

<style scoped>
.nested-grid { display: grid; grid-template-columns: .95fr 1fr 1fr; gap: 7px; }
.nested h3 { font-size: 10px; margin: 0 0 3px; white-space: nowrap; }
.grid-scene { display: grid; grid-template-columns: 11px repeat(4,minmax(0,1fr)); gap: 2px; margin: 7px 0 3px; }
.grid-scene i { text-align: center; background: var(--bg-code); border: 1px solid var(--border-subtle); font: normal 8px/17px var(--mono-font); border-radius: 2px; }
.grid-scene .axis { border-color: transparent; background: none; color: var(--ink-muted); }
.grid-scene .covered { background: var(--emerald-bg); border-color: var(--emerald-border); color: var(--emerald); }
.outer-tree { position: relative; height: 140px; }
.outer-tree svg { position: absolute; top: 0; width: 100%; height: 140px; }
.outer-tree button { min-height: 18px; position: absolute; transform: translate(-50%, -50%); padding: 1px 2px; font: 8px var(--mono-font); }
.outer-tree button.partial { border-color: var(--cobalt-border); color: var(--cobalt); }
.outer-tree button.full { border-color: var(--emerald-border); color: var(--emerald); }
.outer-tree button[aria-pressed=true] { outline: 1px solid var(--cobalt); }
.y-tree { color: var(--tone); background: var(--wash); border: 1px solid var(--rule); margin-bottom: 4px; padding: 2px 3px 0; border-radius: 3px; }
.y-tree svg { height: 62px; }
.y-tree text { fill: var(--tone); font-size: 8px; font-weight: 750; }
.y-tree .off { opacity: .26; }
.y-tree .off + text { fill: var(--ink-muted); }
</style>
