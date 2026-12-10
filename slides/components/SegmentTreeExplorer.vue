<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

const props = defineProps<{ mode: 'build' | 'query' | 'lazy' }>()
const nodes = [
  { id: 1, l: 1, r: 5, x: 204, y: 29, depth: 0 },
  { id: 2, l: 1, r: 3, x: 107, y: 83, depth: 1 },
  { id: 3, l: 4, r: 5, x: 309, y: 83, depth: 1 },
  { id: 4, l: 1, r: 2, x: 61, y: 137, depth: 2 },
  { id: 5, l: 3, r: 3, x: 151, y: 137, depth: 2 },
  { id: 6, l: 4, r: 4, x: 263, y: 137, depth: 2 },
  { id: 7, l: 5, r: 5, x: 354, y: 137, depth: 2 },
  { id: 8, l: 1, r: 1, x: 27, y: 191, depth: 3 },
  { id: 9, l: 2, r: 2, x: 96, y: 191, depth: 3 },
]
const initialValues = [0, 15, 6, 9, 3, 3, 4, 5, 1, 2]
const byId = (id: number) => nodes[id - 1]
const steps: { id: number; kind: 'enter' | 'leaf' | 'pull' }[] = []
function buildSteps(id: number) {
  const node = byId(id)
  steps.push({ id, kind: 'enter' })
  if (node.l === node.r) {
    steps.push({ id, kind: 'leaf' })
    return
  }
  buildSteps(id << 1)
  buildSteps(id << 1 | 1)
  steps.push({ id, kind: 'pull' })
}
buildSteps(1)

const tab = ref('interactive')
const step = ref(0)
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
const maxStep = computed(() => props.mode === 'build' ? steps.length : 6)

function pause() {
  clearInterval(timer)
  playing.value = false
}
function next() {
  step.value = Math.min(step.value + 1, maxStep.value)
  if (step.value === maxStep.value) pause()
}
function reset() {
  pause()
  step.value = 0
}
function togglePlay() {
  if (playing.value) { pause(); return }
  if (step.value === maxStep.value) step.value = 0
  playing.value = true
  timer = setInterval(next, 560)
}
function setTab(name: string) {
  tab.value = name
  pause()
}
onBeforeUnmount(pause)

const build = computed(() => {
  const events = steps.slice(0, step.value)
  const current = events.at(-1)
  const values = new Map(events.filter(event => event.kind !== 'enter').map(event => [event.id, initialValues[event.id]]))
  if (!current) return { values, message: '从根节点 1 开始，数组 a = [1, 2, 3, 4, 5]。' }
  const node = byId(current.id)
  if (current.kind === 'leaf') return { current, values, message: '叶子赋值：val[' + current.id + '] = a[' + node.l + '] = ' + values.get(current.id) }
  const left = current.id << 1
  const right = left | 1
  if (current.kind === 'pull') return { current, values, message: 'pushup：val[' + current.id + '] = ' + values.get(left) + ' + ' + values.get(right) + ' = ' + values.get(current.id) }
  return { current, values, message: node.l === node.r ? '抵达叶子 p = ' + current.id : '递归下潜 p = ' + current.id + '；p << 1 = ' + left + '，p << 1 | 1 = ' + right }
})

const ql = ref(2)
const qr = ref(4)
const ranges = [[2, 4], [1, 4], [2, 5], [3, 5]]
function setRange(l: number, r: number) {
  ql.value = l
  qr.value = r
}
const query = computed(() => {
  const status = new Map<number, 'blue' | 'green'>()
  const levels = [0, 0, 0, 0]
  const terms: number[] = []
  function visit(id: number) {
    const n = byId(id)
    if (n.l > qr.value || n.r < ql.value) return
    levels[n.depth]++
    if (n.l >= ql.value && n.r <= qr.value) {
      status.set(id, 'green')
      terms.push(initialValues[id])
    } else {
      status.set(id, 'blue')
      visit(id << 1)
      visit(id << 1 | 1)
    }
  }
  visit(1)
  return { status, levels, text: terms.join(' + ') + ' = ' + terms.reduce((sum, item) => sum + item, 0) }
})

const lazyScript = [
  { active: [], tags: {}, stale: [], message: '初始满树。下一步执行 [1,3] += 2。' },
  { active: [1, 2], tags: { 2: 2 }, stale: [4, 5, 8, 9], message: '在 2:[1,3] 记 lazy = +2；val: 6 → 12。回溯更新根。' },
  { active: [2], tags: { 2: 2 }, stale: [4, 5, 8, 9], message: 'Query [2,3] 到达节点 2；部分相交，要先 pushdown。' },
  { active: [2, 4, 5], tags: { 4: 2, 5: 2 }, stale: [8, 9], message: '2 → 4、5：val[4] = 7，val[5] = 5；清除 2 的标记。' },
  { active: [4, 8, 9], tags: { 5: 2, 8: 2, 9: 2 }, stale: [], message: '4 → 8、9：val[8] = 3，val[9] = 4；清除 4 的标记。' },
  { active: [9], tags: { 5: 2, 8: 2, 9: 2 }, stale: [], message: '左支覆盖 9:[2,2]，直接返回 4。' },
  { active: [5, 9], tags: { 5: 2, 8: 2, 9: 2 }, stale: [], message: '右支命中 5:[3,3]，返回 5；Query [2,3] = 4 + 5 = 9。' },
]
const lazy = computed(() => ({ ...lazyScript[step.value], tags: lazyScript[step.value].tags as Record<number, number> }))
function value(id: number) {
  if (props.mode === 'build') return build.value.values.get(id) ?? '—'
  let sum = initialValues[id]
  if (props.mode !== 'lazy') return sum
  if (step.value >= 1 && [1, 2].includes(id)) sum += 6
  if (step.value >= 3 && [4, 5].includes(id)) sum += id === 4 ? 4 : 2
  if (step.value >= 4 && [8, 9].includes(id)) sum += 2
  return sum
}
function tone(id: number) {
  if (props.mode === 'query') return query.value.status.get(id) ?? 'neutral'
  if (props.mode === 'build') {
    if (build.value.current?.id === id) return 'blue'
    return build.value.values.has(id) ? 'green' : 'neutral'
  }
  if ((id === 9 && step.value >= 5) || (id === 5 && step.value === 6)) return 'green'
  if (lazy.value.stale.includes(id) || lazy.value.tags[id]) return 'amber'
  return lazy.value.active.includes(id) ? 'blue' : 'neutral'
}
function stale(id: number) { return props.mode === 'lazy' && lazy.value.stale.includes(id) }
</script>

<template>
  <section class="viz explorer" @keydown.stop>
    <div v-if="mode === 'build'" class="toolbar">
      <button :aria-pressed="tab === 'interactive'" @pointerdown.stop @click.stop="setTab('interactive')">交互步进建树</button>
      <button :aria-pressed="tab === 'original'" @pointerdown.stop @click.stop="setTab('original')">原版动画演示</button>
    </div>
    <template v-if="mode === 'build' && tab === 'original'">
      <img class="media-tab" src="/images/segtree-build.webp" alt="原稿所附 22 帧递归建树动画" />
      <div class="legend"><span class="tone-blue">原稿 · 22 帧建树动画</span></div>
    </template>
    <template v-else>
      <div v-if="mode === 'query'" class="toolbar">
        <button v-for="[l, r] in ranges" :key="l + ':' + r" :aria-pressed="ql === l && qr === r"
          @pointerdown.stop @click.stop="setRange(l, r)">[{{ l }}, {{ r }}]</button>
        <span class="mono range-label">[{{ ql }},{{ qr }}]</span>
      </div>
      <div v-if="mode === 'query'" class="toolbar adjust">
        <button :disabled="ql === 1" @pointerdown.stop @click.stop="ql--">ql −</button>
        <button :disabled="ql === qr" @pointerdown.stop @click.stop="ql++">ql +</button>
        <button :disabled="qr === ql" @pointerdown.stop @click.stop="qr--">qr −</button>
        <button :disabled="qr === 5" @pointerdown.stop @click.stop="qr++">qr +</button>
      </div>
      <div v-else class="toolbar">
        <button :disabled="step === 0" @pointerdown.stop @click.stop="pause(); step--">上一步</button>
        <button :disabled="step === maxStep" @pointerdown.stop @click.stop="pause(); next()">下一步</button>
        <button v-if="mode === 'build'" @pointerdown.stop @click.stop="togglePlay">{{ playing ? '暂停' : '自动播放' }}</button>
        <button @pointerdown.stop @click.stop="reset">重置</button>
        <span class="mono range-label" data-step>{{ String(step).padStart(2, '0') }} / {{ maxStep }}</span>
      </div>
      <svg viewBox="0 0 400 220" role="img" aria-label="数组 [1,2,3,4,5] 的九节点线段树">
        <path d="M2 29H398 M2 83H398 M2 137H398 M2 191H398" class="drawing-guide" />
        <line v-for="node in nodes.slice(1)" :key="'e' + node.id"
          :x1="byId(node.id >> 1).x" :y1="byId(node.id >> 1).y" :x2="node.x" :y2="node.y"
          :class="['diagram-line', 'tone-' + tone(node.id), { stale: stale(node.id) }]" />
        <g v-for="node in nodes" :key="node.id" :transform="'translate(' + node.x + ',' + node.y + ')'"
          :class="'tone-' + tone(node.id)">
          <rect x="-25" y="-16" width="50" height="31" rx="4" :class="['diagram-node', { stale: stale(node.id) }]" />
          <text x="0" y="-3" text-anchor="middle" class="diagram-copy">{{ node.id }}:[{{ node.l }},{{ node.r }}]</text>
          <text x="0" y="10" text-anchor="middle" class="diagram-value">{{ value(node.id) }}</text>
          <text v-if="mode === 'lazy' && lazy.tags[node.id]" x="0" y="24" text-anchor="middle" class="tag-label">lazy +{{ lazy.tags[node.id] }}</text>
        </g>
      </svg>
      <div v-if="mode === 'query'" class="legend levels">
        <span v-for="(count, layer) in query.levels" :key="layer" class="mono tone-blue">L{{ layer }}: {{ count }}</span>
        <span>每层 ≤ 4</span>
      </div>
      <div v-if="mode === 'query'" class="viz-status tone-green" data-viz-status>区间和 · {{ query.text }}</div>
      <div v-else class="viz-status" :class="mode === 'lazy' ? 'tone-amber' : 'tone-blue'" data-viz-status>
        {{ mode === 'build' ? build.message : lazy.message }}
      </div>
      <div v-if="mode === 'query'" class="legend">
        <span class="tone-green">覆盖返回</span><span class="tone-blue">部分相交</span><span class="tone-neutral">未访问</span>
      </div>
      <div v-if="mode === 'lazy'" class="legend">
        <span class="tone-amber">标记 / 虚线为过时子节点</span><span class="tone-green">查询命中</span>
      </div>
    </template>
  </section>
</template>

<style scoped>
.range-label { margin-left: auto; color: var(--ink-secondary); }
.adjust { margin-bottom: 2px; }
.levels { margin: 0 0 5px; }
.tag-label { fill: var(--amber); font-size: 8px; font-weight: 700; }
.explorer svg { max-height: 232px; }
</style>
