<script setup lang="ts">
defineProps<{ label: string; value: string; /** Still to do: the value is quieter. */ open?: boolean }>()
</script>

<template>
  <div class="fact"><span>{{ label }}</span><b :class="{ open }">{{ value }}</b></div>
</template>

<style scoped>
.fact { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); min-height: 52px; padding: 13px 0; font: var(--body); color: var(--ink2); }
.fact + .fact { box-shadow: inset 0 1px 0 var(--line); }
b { flex: none; max-width: 60%; font: var(--strong); color: var(--ink); text-align: right; }
.open { font: var(--body); color: var(--ink2); }
</style>
