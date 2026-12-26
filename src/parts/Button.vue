<script setup lang="ts">
defineProps<{ second?: boolean; busy?: boolean; /** In a row, beside others. */ small?: boolean }>()
</script>

<template>
  <button :class="{ second, small, busy }" :aria-disabled="busy || undefined"><slot /></button>
</template>

<style scoped>
button { display: block; width: 100%; min-height: 52px; padding: var(--space-8) var(--space-16); border-radius: var(--corner); background: var(--act); color: var(--onAct); font: var(--button); transition: transform .12s, opacity .2s .15s; }
button:active { transform: scale(.97); }
.busy { opacity: .5; }
.small { width: auto; min-height: 44px; padding: var(--space-4) var(--space-12); font: var(--strong); }
.second, .small { background: var(--act2); color: var(--onAct2); }
/* there are two in every row: only one of them is filled, and softly */
.small.second { background: none; color: var(--act); }
</style>
