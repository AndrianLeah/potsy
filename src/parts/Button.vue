<script setup lang="ts">
defineProps<{ second?: boolean; busy?: boolean }>()
</script>

<template>
  <button :class="{ second }" :aria-disabled="busy || undefined"><slot /></button>
</template>

<style scoped>
button { display: block; width: 100%; min-height: 52px; padding: var(--space-8) var(--space-16); border-radius: var(--corner); background: var(--act); color: var(--onAct); font: var(--button); transition: transform .12s, opacity .2s .15s; }
button:active { transform: scale(.97); }
[aria-disabled] { opacity: .5; }
.second { background: var(--act2); color: var(--onAct2); }
</style>
