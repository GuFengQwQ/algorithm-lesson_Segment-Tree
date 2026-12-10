<script setup lang="ts">
import { useNav } from '@slidev/client'
import { computed } from 'vue'

const nav = useNav()
const visible = computed(() => !['cover', 'section', 'intermission'].includes(nav.currentLayout.value))
const chapter = computed(() => nav.currentSlideRoute.value?.meta?.slide?.frontmatter?.chapter ?? '课程路线')
</script>

<template>
  <div v-if="visible" class="deck-top" aria-hidden="true">
    <div class="deck-progress" :style="{ width: (100 * nav.currentPage.value / nav.total.value) + '%' }" />
    <div class="deck-crumb">{{ chapter }}</div>
  </div>
</template>
