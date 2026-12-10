<script setup lang="ts">
import { computed, ref } from 'vue'

const scale = ref(500_000)
const presets = [[1_000, '10³'], [100_000, '10⁵'], [500_000, '5×10⁵']] as const
const format = new Intl.NumberFormat('en-US')
const methods = [
  { name: '暴力数组', query: 'O(n)', change: 'O(1) / O(n)', cost: (n: number) => [n, n], tip: '点加 O(1)，区间加 O(n)' },
  { name: '前缀和', query: 'O(1)', change: 'O(n)', cost: (n: number) => [1, n], tip: '修改要重算后缀' },
  { name: '分块', query: 'O(√n)', change: 'O(√n)', cost: (n: number) => [Math.ceil(Math.sqrt(n)), Math.ceil(Math.sqrt(n))], tip: '卡常 / 易被卡' },
  { name: '线段树', query: 'O(log n)', change: 'O(log n)', cost: (n: number) => [Math.ceil(Math.log2(n)), Math.ceil(Math.log2(n))], tip: '两项均为对数量级' },
]
const rows = computed(() => methods.map(method => {
  const [query, change] = method.cost(scale.value)
  const total = Math.ceil(scale.value / 2) * query + Math.floor(scale.value / 2) * change
  const width = (perOp: number) => (100 * Math.log10(1 + perOp) / Math.log10(1 + scale.value)) + '%'
  return { ...method, total, widths: [width(query), width(change)] }
}))
</script>

<template>
  <section class="viz balance" @keydown.stop>
    <div class="toolbar">
      <strong data-scale>n = q = {{ format.format(scale) }}</strong>
      <button v-for="[n, label] in presets" :key="n" :aria-pressed="scale === n"
        @pointerdown.stop @click.stop="scale = n">{{ label }}</button>
    </div>
    <table class="deck-table">
      <thead><tr><th>方案</th><th>单次查询</th><th>单次修改</th><th>每次估算 · 对数刻度</th><th>q 次估算操作量</th></tr></thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="row.name" :class="{ recommended: index === 3 }">
          <td>{{ row.name }} <small>{{ row.tip }}</small></td>
          <td class="mono">{{ row.query }}</td>
          <td class="mono">{{ row.change }}</td>
          <td><div class="balance-bars"><i v-for="(width, k) in row.widths" :key="k" :style="{ width }" /></div></td>
          <td class="mono">{{ format.format(row.total) }}</td>
        </tr>
      </tbody>
    </table>
    <div class="legend">
      <span class="tone-blue">查询</span><span class="tone-amber">区间加</span>
      <span class="tone-green">线段树</span> 总量按查询与区间加各半估算，忽略常数与建树。
    </div>
  </section>
</template>

<style scoped>
.balance { padding: 14px; }
.balance .toolbar strong { margin-right: 8px; font: 700 13px var(--mono-font); }
.balance table td { height: 54px; }
.balance td small { display: block; color: var(--ink-secondary); font-size: 10px; margin-top: 2px; }
.balance-bars { width: 180px; display: grid; gap: 5px; }
.balance-bars i { height: 5px; border-radius: 3px; background: var(--cobalt); transition: width .25s ease; }
.balance-bars i + i { background: var(--amber); }
.recommended { color: var(--emerald); background: var(--emerald-bg); }
.recommended i { background: var(--emerald); }
.recommended i + i { opacity: .62; }
</style>
