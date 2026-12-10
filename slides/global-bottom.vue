<script setup lang="ts">
import { useNav } from '@slidev/client'
import { computed } from 'vue'

const nav = useNav()
const visible = computed(() => !['cover', 'section', 'intermission'].includes(nav.currentLayout.value))
const pad = (page: number) => String(page).padStart(2, '0')
</script>

<template>
  <footer v-if="visible" class="deck-footer">
    <span>线段树专题 · Segment Tree</span>
    <span class="folio">{{ pad(nav.currentPage.value) }} / {{ pad(nav.total.value) }}</span>
  </footer>
</template>
