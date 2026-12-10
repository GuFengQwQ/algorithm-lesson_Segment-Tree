<script setup lang="ts">
const points = [
  { x: 190, y: 57, r: 31, label: '[1,5]', tone: 'blue' },
  { x: 93, y: 142, r: 29, label: '[1,3]', tone: 'blue' },
  { x: 291, y: 142, r: 29, label: '[4,5]', tone: 'teal' },
  { x: 47, y: 235, r: 23, label: '[1,2]', tone: 'blue' },
  { x: 139, y: 235, r: 22, label: '3', tone: 'green' },
  { x: 243, y: 235, r: 22, label: '4', tone: 'teal' },
  { x: 339, y: 235, r: 22, label: '5', tone: 'teal' },
  { x: 22, y: 304, r: 18, label: '1', tone: 'teal' },
  { x: 78, y: 304, r: 18, label: '2', tone: 'green' },
]
const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [3, 7], [3, 8]]
const route = ['建树', '查询', '懒标记', '代数', '动态开点', '主席树', '标记永久化', '树套树', '李超树']
</script>

<template>
  <main class="slidev-layout cover deck-cover">
    <div class="cover-main">
      <div class="cover-copy"><slot /></div>
      <svg viewBox="0 0 380 340" class="cover-tree" aria-label="区间 [1,5] 的二叉分解示意图" role="img">
        <path d="M8 57H370 M8 142H370 M8 235H370 M8 304H370" class="drawing-guide" />
        <g v-for="[a, b] in edges" :key="b">
          <line :x1="points[a].x" :y1="points[a].y" :x2="points[b].x" :y2="points[b].y"
            :class="['cover-edge', points[b].tone === 'teal' ? 'historical' : '']" />
        </g>
        <g v-for="node in points" :key="node.label" :class="'tone-' + node.tone">
          <circle :cx="node.x" :cy="node.y" :r="node.r" class="diagram-node" />
          <text :x="node.x" :y="node.y" class="drawing-label" dominant-baseline="central" text-anchor="middle">{{ node.label }}</text>
        </g>
      </svg>
    </div>
    <ol class="cover-route" aria-label="九章课程路线">
      <li v-for="(name, i) in route" :key="name"><span>{{ String(i + 1).padStart(2, '0') }}</span>{{ name }}</li>
    </ol>
  </main>
</template>
