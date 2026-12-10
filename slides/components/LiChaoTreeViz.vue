<script setup lang="ts">
import { computed, ref } from 'vue'

type Line = { slope: number; intercept: number }
const cases = [
  { name: '左半相交', g: { slope: 0, intercept: 6 }, f: { slope: -.95, intercept: 9 } },
  { name: '右半相交', g: { slope: 1.3, intercept: 2 }, f: { slope: .15, intercept: 9 } },
  { name: '完全被压制', g: { slope: .25, intercept: 7 }, f: { slope: .2, intercept: 3 } },
]
const chosen = ref(0), step = ref(0), position = ref(4), original = ref(false)
const evaluate = (line: Line, x: number) => line.slope * x + line.intercept
const pretty = (value: number) => Number(value.toFixed(2))
const x = (i: number) => 36 + 42 * i
const y = (v: number) => 172 - 10.5 * v
const current = computed(() => {
  const { g, f } = cases[chosen.value]
  const swapped = evaluate(f, 4) > evaluate(g, 4)
  const [winner, loser] = swapped ? [f, g] : [g, f]
  const side = evaluate(loser, 0) > evaluate(winner, 0) ? 'left' :
    evaluate(loser, 8) > evaluate(winner, 8) ? 'right' : 'none'
  return { g, f, swapped, winner, loser, side }
})
const status = computed(() => {
  const { g, f, swapped, side } = current.value
  if (step.value === 0) return '比较中点：f(m) = ' + pretty(evaluate(f, 4)) + '；g(m) = ' + pretty(evaluate(g, 4)) + '。'
  if (step.value === 1) return swapped ? 'f(m) > g(m)，执行 swap(f, g)，新线段成为当前标记。' : 'f(m) ≤ g(m)，当前标记 g 留在节点。'
  return side === 'left' ? 'g 留在当前节点；f 只递归到左儿子。' :
    side === 'right' ? 'g 留在当前节点；f 只递归到右儿子。' : 'g 留在当前节点；f 在两端均不占优，无需下传。'
})
function choose(index: number) { chosen.value = index; step.value = 0 }
function reset() { choose(0); position.value = 4 }
const paths = computed(() => [
  { line: current.value.g, tone: 'blue', original: 'g' },
  { line: current.value.f, tone: 'red', original: 'f' },
])
const answer = computed(() => pretty(Math.max(...paths.value.map(path => evaluate(path.line, position.value)))))
</script>

<template>
  <section class="viz lichao" @keydown.stop>
    <div class="toolbar">
      <button :aria-pressed="!original" @pointerdown.stop @click.stop="original = false">交互几何演示</button>
      <button :aria-pressed="original" @pointerdown.stop @click.stop="original = true">原版原理图</button>
    </div>
    <img v-if="original" class="media-tab" src="/images/lichao-geometry.png" alt="原稿李超线段树比较线段的原理图" />
    <template v-else>
      <div class="toolbar">
        <button v-for="(item, i) in cases" :key="item.name" :aria-pressed="i === chosen"
          @pointerdown.stop @click.stop="choose(i)">{{ item.name }}</button>
      </div>
      <svg viewBox="0 0 394 195" role="img" aria-label="李超树中点比较，两条候选线和可拖动的查询线">
        <g v-if="step === 2">
          <rect :x="current.side === 'left' ? x(4) : x(0)" y="13"
            :width="current.side === 'none' ? 336 : 168" height="159" fill="#ECFDF5" stroke="#A7F3D0" />
          <rect v-if="current.side !== 'none'" :x="current.side === 'right' ? x(4) : x(0)" y="13"
            width="168" height="159" fill="#FFF1F2" fill-opacity=".47" stroke="#BE123C" stroke-dasharray="4 4" />
        </g>
        <path d="M36 50H372 M36 90H372 M36 131H372" class="drawing-guide" />
        <path d="M36 13V172H383" class="diagram-line tone-neutral" />
        <line :x1="x(4)" :x2="x(4)" y1="13" y2="172" stroke="#9CA3AF" stroke-dasharray="4 4" />
        <line :x1="x(position)" :x2="x(position)" y1="13" y2="172" stroke="#047857" opacity=".8" />
        <g v-for="path in paths" :key="path.original" :class="'tone-' + path.tone">
          <line :x1="x(0)" :y1="y(evaluate(path.line,0))" :x2="x(8)" :y2="y(evaluate(path.line,8))"
            :class="['diagram-line', { winning: step === 2 && path.line === current.winner }]" />
          <circle :cx="x(4)" :cy="y(evaluate(path.line,4))" r="3.8" class="line-dot" />
          <text :x="x(8) + 6" :y="y(evaluate(path.line, 8)) + 3" class="diagram-copy">{{ step > 0 && current.swapped ? (path.original === 'f' ? 'g' : 'f') : path.original }}</text>
        </g>
        <circle :cx="x(position)" :cy="y(answer)" r="4" class="query-dot" />
        <text v-for="(label, i) in ['l = 0','m = 4','r = 8']" :key="label"
          :x="x(i * 4)" y="188" class="diagram-muted" text-anchor="middle">{{ label }}</text>
      </svg>
      <div class="toolbar slider">
        <label for="lichao-point">查询点</label>
        <input id="lichao-point" v-model.number="position" type="range" min="0" max="8" step="1" @pointerdown.stop @click.stop />
        <strong class="mono" data-li-answer>k = {{ position }} · max = {{ answer }}</strong>
      </div>
      <div class="toolbar">
        <button :disabled="step === 0" @pointerdown.stop @click.stop="step--">上一步</button>
        <button :disabled="step === 2" @pointerdown.stop @click.stop="step++">下一步</button>
        <button @pointerdown.stop @click.stop="reset">重置</button>
      </div>
      <div class="viz-status" data-viz-status>{{ status }}</div>
    </template>
  </section>
</template>

<style scoped>
.lichao svg { max-height: 193px; margin: 1px 0 4px; }
.lichao svg .diagram-line { stroke-width: 2; }
.lichao svg .winning { stroke-width: 3; }
.line-dot { fill: white; stroke: var(--tone); stroke-width: 1.6; }
.query-dot { fill: var(--emerald); stroke: white; stroke-width: 1; }
.slider input { width: 111px; }
.slider strong { font-size: 10px; color: var(--emerald); }
</style>
