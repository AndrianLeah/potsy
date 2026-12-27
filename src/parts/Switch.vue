<script setup lang="ts">
defineProps<{ label: string; on: boolean }>()
</script>

<template>
  <button type="button" role="switch" :aria-checked="on">{{ label }}<i /></button>
</template>

<style scoped>
button { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); width: 100%; min-height: 52px; padding: var(--space-8) 0; font: var(--body); color: var(--ink2); text-align: left; }
i { flex: none; width: 52px; height: 32px; padding: var(--space-4); border-radius: var(--round); background: var(--ink2); transition: background .16s; }
i::after { content: ""; display: block; width: 24px; height: 24px; border-radius: 50%; background: var(--ground); transition: transform .16s; }
/* among the facts of a place, beside its words */
@media (min-width: 720px) and (min-height: 500px) { .full .facts > button { justify-content: flex-start; min-height: 44px; padding: 0; } }
[aria-checked="true"] i { background: var(--act); }
[aria-checked="true"] i::after { transform: translateX(20px); }
</style>
