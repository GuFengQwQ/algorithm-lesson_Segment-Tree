<template>
  <main class="slidev-layout two-cols-header deck-column-header">
    <header><slot /></header>
    <div class="deck-columns">
      <div><slot name="left" /></div>
      <div><slot name="right" /></div>
    </div>
  </main>
</template>
