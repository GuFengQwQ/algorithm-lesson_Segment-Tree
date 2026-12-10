<script setup lang="ts">
defineProps<{ number: string; subtitle: string; prevPain: string; nextIdea: string }>()
</script>

<template>
  <main class="slidev-layout section deck-section">
    <div class="section-hero">
      <div class="section-number" aria-hidden="true">{{ number }}</div>
      <div class="section-heading">
        <div class="eyebrow">{{ subtitle }}</div>
        <slot />
      </div>
    </div>
    <div class="section-bridge">
      <div class="bridge-heading">承上启下 · 破局桥</div>
      <div class="bridge-grid">
        <div class="bridge-cell tone-red"><strong>上一步瓶颈</strong><p>{{ prevPain }}</p></div>
        <span class="bridge-arrow" aria-hidden="true">→</span>
        <div class="bridge-cell tone-blue"><strong>本章破局思路</strong><p>{{ nextIdea }}</p></div>
      </div>
    </div>
  </main>
</template>
