<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

type Node = { level: number; slot: number; sum: number; left?: Node; right?: Node }
type Point = { x: number; y: number; z: number }
type Screen = { x: number; y: number; depth: number; scale: number }
type View = 'perspective' | 'front' | 'top'
const colors = ['#64748B', '#1D4ED8', '#047857', '#BE123C', '#B45309']
const colorsPale = ['#F1F5F9', '#EFF6FF', '#ECFDF5', '#FFF1F2', '#FFFBEB']
const teal = '#0F766E'
const colorIndex = (version: number) => version === 0 ? 0 : 1 + (version - 1) % (colors.length - 1)
const layerColor = (version: number) => colors[colorIndex(version)]
const layerFill = (version: number) => colorsPale[colorIndex(version)]
const presets = [{ pos: 2, change: 3 }, { pos: 4, change: 5 }, { pos: 1, change: 2 }, { pos: 2, change: 4 }]
const slots = [
  { x: 0, z: -1.16, l: 1, r: 4 },
  { x: -1.14, z: 0, l: 1, r: 2 }, { x: 1.14, z: 0, l: 3, r: 4 },
  { x: -1.71, z: 1.14, l: 1, r: 1 }, { x: -.57, z: 1.14, l: 2, r: 2 },
  { x: .57, z: 1.14, l: 3, r: 3 }, { x: 1.71, z: 1.14, l: 4, r: 4 },
]
function empty(slot = 0): Node {
  return { level: 0, slot, sum: 0,
    ...(slot < 3 ? { left: empty(2 * slot + 1), right: empty(2 * slot + 2) } : {}) }
}
const base = empty()
const edits = ref<{ pos: number; change: number }[]>([])
const roots = computed(() => {
  const result = [base]
  function change(old: Node, level: number, pos: number, weight: number): Node {
    const node = { ...old, level, sum: old.sum + weight }
    if (old.left && old.right) {
      if (pos <= slots[old.left.slot].r) node.left = change(old.left, level, pos, weight)
      else node.right = change(old.right, level, pos, weight)
    }
    return node
  }
  edits.value.forEach((edit, index) => result.push(change(result[index], index + 1, edit.pos, edit.change)))
  return result
})
const level = computed(() => edits.value.length)
const total = computed(() => level.value * 3)
const savings = computed(() => level.value ? Math.round(100 * (1 - total.value / (7 * level.value))) : 0)
const oldVersion = ref(0)
const newVersion = ref(0)
const position = ref(2)
const increment = ref<number | ''>(3)
const insertion = computed(() => edits.value.at(-1))
const canInsert = computed(() => typeof increment.value === 'number' &&
  Number.isSafeInteger(increment.value) && increment.value > 0 &&
  Number.isSafeInteger(roots.value[level.value].sum + increment.value))
const difference = computed(() => {
  const newer = roots.value[newVersion.value]?.sum ?? 0
  const older = roots.value[oldVersion.value]?.sum ?? 0
  return newer + ' − ' + older + ' = ' + (newer - older)
})
function append(edit: { pos: number; change: number }) {
  edits.value.push(edit)
  oldVersion.value = level.value - 1
  newVersion.value = level.value
}
function next() {
  if (level.value < presets.length) append(presets[level.value])
}
function custom() {
  if (!canInsert.value || typeof increment.value !== 'number') return
  append({ pos: position.value, change: increment.value })
}
function undo() {
  edits.value.pop()
  oldVersion.value = Math.min(oldVersion.value, Math.max(0, level.value - 1))
  newVersion.value = level.value
}

const canvas = ref<HTMLCanvasElement>()
const view = ref<View>('perspective')
const camera = { yaw: -.45, pitch: .39, zoom: 1 }
const target = { ...camera }
const scaleY = .96
let frame = 0
let drag: { pointer: number; x: number; y: number } | undefined
let context: CanvasRenderingContext2D | null = null
let resizeObserver: ResizeObserver | undefined

function choose(preset: View) {
  view.value = preset
  if (preset === 'perspective') Object.assign(target, { yaw: -.45, pitch: .39, zoom: 1 })
  if (preset === 'front') Object.assign(target, { yaw: 0, pitch: .55, zoom: 1 })
  if (preset === 'top') Object.assign(target, { yaw: .08, pitch: 1.44, zoom: 1 })
  schedule()
}
function zoom(factor: number) {
  target.zoom = Math.max(.7, Math.min(1.58, target.zoom * factor))
  schedule()
}
function reset() {
  edits.value = []
  oldVersion.value = newVersion.value = 0
  position.value = 2
  increment.value = 3
  choose('perspective')
}
function onPointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  canvas.value?.setPointerCapture(event.pointerId)
  drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY }
}
function onPointerMove(event: PointerEvent) {
  if (drag?.pointer !== event.pointerId) return
  view.value = 'perspective'
  target.yaw += (event.clientX - drag.x) * .009
  target.pitch = Math.max(-.8, Math.min(1.54, target.pitch - (event.clientY - drag.y) * .009))
  drag.x = event.clientX
  drag.y = event.clientY
  schedule()
}
function endDrag(event: PointerEvent) {
  if (drag?.pointer === event.pointerId) drag = undefined
}
function world(node: Node): Point {
  const slot = slots[node.slot]
  return { x: slot.x, y: node.level * scaleY, z: slot.z }
}

function render() {
  if (!canvas.value || !context) return
  const ctx = context
  const { clientWidth: width, clientHeight: height } = canvas.value
  if (!width || !height) return
  const dpr = window.devicePixelRatio || 1
  const bw = Math.round(width * dpr), bh = Math.round(height * dpr)
  if (canvas.value.width !== bw || canvas.value.height !== bh) {
    canvas.value.width = bw
    canvas.value.height = bh
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const { yaw, pitch } = camera
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw)
  const unitsHigh = Math.max(5.25, 2.35 + level.value * .975)
  const unit = Math.min(width / 10, height / unitsHigh) * camera.zoom
  function project(point: Point): Screen {
    const y = point.y - level.value * scaleY / 2
    const x1 = point.x * cy - point.z * sy
    const z1 = point.z * cy + point.x * sy
    const y1 = y * cp - z1 * sp
    const depth = y * sp + z1 * cp
    const focalLength = Math.max(10, level.value * .9 + 5)
    const scale = focalLength / (focalLength - depth)
    return { x: width * .49 + x1 * scale * unit, y: height * .52 - y1 * scale * unit, depth, scale }
  }
  function stroke(a: Point, b: Point, color: string, width: number, dashed = false) {
    const u = project(a), v = project(b)
    ctx.beginPath()
    ctx.moveTo(u.x, u.y)
    ctx.lineTo(v.x, v.y)
    ctx.setLineDash(dashed ? [4, 4] : [])
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke()
    ctx.setLineDash([])
  }
  const activePair = (i: number) => i === oldVersion.value || i === newVersion.value
  const platforms = roots.value.map((_, i) => {
    const y = i * scaleY
    const corners = [
      { x: -2.65, y, z: -1.52 }, { x: 2.65, y, z: -1.52 },
      { x: 2.65, y, z: 1.55 }, { x: -2.65, y, z: 1.55 },
    ].map(project)
    return { i, y, corners, labelY: project({ x: 0, y, z: 0 }).y }
  })
  if (pitch < 0) platforms.reverse()
  ctx.font = '650 10px "JetBrains Mono Variable", monospace'
  const labelWidth = Math.ceil(ctx.measureText('rt[' + level.value + ']').width) + 12
  const rightmostCorner = Math.max(...platforms.flatMap(platform => platform.corners.map(p => p.x)))
  const labelLeft = Math.min(width - labelWidth - 8, rightmostCorner + 10)

  // Reserve a separate strip for the labels even when zoom moves geometry offscreen.
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, labelLeft - 4, height)
  ctx.clip()
  for (const { i, y, corners } of platforms) {
    ctx.beginPath()
    corners.forEach((p, n) => {
      if (n === 0) ctx.moveTo(p.x, p.y)
      else ctx.lineTo(p.x, p.y)
    })
    ctx.closePath()
    ctx.fillStyle = layerColor(i) + (activePair(i) ? '13' : '08')
    ctx.fill()
    ctx.strokeStyle = layerColor(i) + (activePair(i) ? '88' : '35')
    ctx.lineWidth = activePair(i) ? 1.3 : .8
    ctx.stroke()
    for (const x of [-2, -1, 0, 1, 2]) stroke({ x, y, z: -1.52 }, { x, y, z: 1.55 }, layerColor(i) + '23', .7)
    for (const z of [-1, 0, 1]) stroke({ x: -2.65, y, z }, { x: 2.65, y, z }, layerColor(i) + '23', .7)
  }

  const nodes = new Map<string, Node>()
  function collect(node: Node) {
    const key = node.level + ':' + node.slot
    if (nodes.has(key)) return
    nodes.set(key, node)
    if (node.left && node.right) {
      collect(node.left)
      collect(node.right)
    }
  }
  roots.value.forEach(collect)
  const sorted = [...nodes.values()].map(node => ({ node, at: project(world(node)) })).sort((a, b) => a.at.depth - b.at.depth)
  for (const { node } of sorted) {
    for (const child of [node.left, node.right]) {
      if (!child) continue
      const shared = child.level !== node.level
      const latest = node.level === level.value && node.level !== 0
      const color = shared ? teal + (latest ? 'B8' : '72') : layerColor(node.level) + (latest ? 'FF' : '74')
      stroke(world(node), world(child), color, latest && !shared ? 2.6 : 1.35, shared)
    }
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const { node, at } of sorted) {
    const latest = node.level === level.value && node.level !== 0
    const radius = (latest ? 10 : 8) * at.scale
    ctx.beginPath()
    ctx.arc(at.x, at.y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = latest ? layerColor(node.level) : layerFill(node.level)
    ctx.fill()
    ctx.lineWidth = activePair(node.level) && node.slot === 0 ? 2 : 1.1
    ctx.strokeStyle = layerColor(node.level)
    ctx.stroke()
    ctx.font = '650 ' + (latest ? 10 : 9) + 'px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = latest ? '#FFFFFF' : layerColor(node.level)
    const label = node.sum >= 1e5 ? node.sum.toExponential(0) : String(node.sum)
    ctx.fillText(label, at.x, at.y + .5)
  }

  ctx.restore()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const labels = platforms.sort((a, b) => a.labelY - b.labelY)
  const spacing = Math.min(17, (height - 24) / Math.max(1, labels.length - 1))
  let nextY = 12
  for (const label of labels) {
    label.labelY = Math.max(label.labelY, nextY)
    nextY = label.labelY + spacing
  }
  nextY = height - 12
  for (const label of labels.reverse()) {
    label.labelY = Math.min(label.labelY, nextY)
    nextY = label.labelY - spacing
    ctx.beginPath()
    ctx.roundRect(labelLeft, label.labelY - 7.5, labelWidth, 15, 3)
    ctx.fillStyle = 'rgba(250, 249, 246, 0.88)'
    ctx.fill()
    ctx.strokeStyle = layerColor(label.i) + '32'
    ctx.lineWidth = .75
    ctx.stroke()
    ctx.fillStyle = layerColor(label.i)
    ctx.fillText('rt[' + label.i + ']', labelLeft + 6, label.labelY + .5)
  }
}
function animate() {
  frame = 0
  let moving = false
  for (const key of ['yaw', 'pitch', 'zoom'] as const) {
    const delta = target[key] - camera[key]
    camera[key] = Math.abs(delta) < .002 ? target[key] : camera[key] + delta * .22
    if (Math.abs(delta) >= .002) moving = true
  }
  render()
  if (moving) schedule()
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(animate)
}
watch([roots, oldVersion, newVersion], schedule)
onMounted(() => {
  if (!canvas.value) return
  context = canvas.value.getContext('2d')
  resizeObserver = new ResizeObserver(schedule)
  resizeObserver.observe(canvas.value)
  schedule()
  document.fonts.ready.then(() => { if (context) schedule() })
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
  context = null
})
</script>

<template>
  <section class="viz persistent" @keydown.stop>
    <div class="toolbar">
      <button :aria-pressed="view === 'perspective'" @pointerdown.stop @click.stop="choose('perspective')">3D 立体视角</button>
      <button :aria-pressed="view === 'front'" @pointerdown.stop @click.stop="choose('front')">正视树结构</button>
      <button :aria-pressed="view === 'top'" @pointerdown.stop @click.stop="choose('top')">俯视版本层</button>
      <button @pointerdown.stop @click.stop="zoom(1.15)">放大</button>
      <button @pointerdown.stop @click.stop="zoom(1 / 1.15)">缩小</button>
    </div>
    <div class="persistent-grid">
      <div class="canvas-panel">
        <canvas ref="canvas" role="img" aria-label="值域 [1,4] 上的主席树版本、节点和与跨层共享边"
          @pointerdown.stop="onPointerDown" @pointermove.stop="onPointerMove"
          @pointerup.stop="endDrag" @pointercancel.stop="endDrag" @lostpointercapture="endDrag"
          @click.stop @wheel.stop.prevent="zoom($event.deltaY < 0 ? 1.10 : 1 / 1.10)" />
        <div class="legend">
          <span class="tone-red">实线 · 本次复制链</span><span class="tone-teal">虚线 · 复用旧子树</span>
          <span class="tone-neutral">圆内为区间和；rt[0] 为未分配的零哨兵示意</span>
        </div>
      </div>
      <aside>
        <div class="toolbar">
          <button :disabled="level >= 4" @pointerdown.stop @click.stop="next">下一步插入</button>
          <button :disabled="level === 0" @pointerdown.stop @click.stop="undo">上一步回退</button>
          <button @pointerdown.stop @click.stop="reset">重置</button>
        </div>
        <p class="mono insertion" data-insertion>{{ insertion ? 'ADD pos=' + insertion.pos + ', +' + insertion.change : 'rt[0] · 空版本' }}</p>
        <div class="toolbar custom-insert">
          <label>位置 <select v-model.number="position" aria-label="位置" @pointerdown.stop @click.stop><option v-for="i in 4" :key="i" :value="i">{{ i }}</option></select></label>
          <label>增量 <input v-model.number="increment" aria-label="增量" type="number" min="1" step="1" @pointerdown.stop @click.stop /></label>
          <button :disabled="!canInsert"
            @pointerdown.stop @click.stop="custom">自定义插入</button>
        </div>
        <div class="version-panel">
          <h3>版本差分 · 值域 [1,4]</h3>
          <div class="toolbar">
            <label>旧版本 <select v-model.number="oldVersion" aria-label="旧版本" @pointerdown.stop @click.stop>
              <option v-for="i in newVersion + 1" :key="i" :value="i - 1">rt[{{ i - 1 }}]</option>
            </select></label>
            <label>新版本 <select v-model.number="newVersion" aria-label="新版本" @pointerdown.stop @click.stop>
              <option v-for="i in level - oldVersion + 1" :key="i" :value="oldVersion + i - 1">rt[{{ oldVersion + i - 1 }}]</option>
            </select></label>
          </div>
          <div class="viz-status tone-green mono" data-difference>v[rt2] − v[rt1] = {{ difference }}</div>
        </div>
        <div class="metrics">
          <div class="metric"><span>当前版本数</span><strong>{{ level + 1 }}</strong></div>
          <div class="metric"><span>已分配节点 tot</span><strong data-tot>{{ total }}</strong></div>
          <div class="metric"><span>较整树复制节省</span><strong>{{ level ? savings + '%' : '—' }}</strong></div>
        </div>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.persistent { padding: 10px 12px 8px; }
.persistent-grid { display: grid; grid-template-columns: minmax(0, 1fr) 235px; gap: 12px; }
.canvas-panel { min-width: 0; }
canvas { width: 100%; height: 267px; display: block; touch-action: none; cursor: grab; border: 1px solid var(--border-subtle); border-radius: 4px; background: var(--bg-canvas); }
canvas:active { cursor: grabbing; }
aside { display: grid; align-content: start; gap: 6px; }
aside .toolbar { margin-bottom: 0; }
.insertion { color: var(--ink-secondary); margin-bottom: 2px; }
.custom-insert input { width: 42px; }
.custom-insert label, .version-panel label { font-size: 10px; white-space: nowrap; }
.version-panel { border: 1px solid var(--border-subtle); border-radius: 4px; padding: 7px; margin-top: 3px; }
.version-panel h3 { font-size: 12px; margin-bottom: 5px; }
.version-panel .viz-status { margin-top: 6px; }
.metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin-top: 7px; }
.metric { display: grid; gap: 2px; text-align: center; padding: 5px 2px; border: 1px solid var(--teal-border); background: var(--teal-bg); border-radius: 4px; color: var(--teal); }
.metric span { font-size: 9px; white-space: nowrap; }
.metric strong { font: 700 17px var(--mono-font); }
</style>
