<template>
  <main class="slidev-layout two-cols deck-columns" :class="$attrs.class">
    <div class="deck-left"><slot /></div>
    <div class="deck-right"><slot name="right" /></div>
  </main>
</template>
