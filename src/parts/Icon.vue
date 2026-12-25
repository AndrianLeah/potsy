<script setup lang="ts">
import { ICONS } from "./icons.ts"

defineProps<{ name: keyof typeof ICONS }>()
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path v-for="([kind, d], i) in ICONS[name]" :key="i" :d="d" :class="kind" />
  </svg>
</template>

<style scoped>
.icon { flex: none; width: 26px; height: 26px; overflow: visible; }
.s { fill: none; stroke: currentColor; stroke-width: 2.03; stroke-linecap: round; stroke-linejoin: round; }
.f { fill: currentColor; }
</style>
