<script setup lang="ts">
import { type IconName, ICONS } from "./icons.ts"

type Shape = readonly (readonly [string, string, string?, string?])[]
defineProps<{ name: IconName }>()
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path v-for="([kind, d, part, turn], i) in ICONS[name] as Shape" :key="i" :d="d" :class="[kind, part]" :style="turn && { transformOrigin: turn }" />
  </svg>
</template>

<style scoped>
.icon { flex: none; width: 26px; height: 26px; overflow: visible; }
.icon.end { width: 22px; height: 22px; }
.s { fill: none; stroke: currentColor; stroke-width: 2.03; stroke-linecap: round; stroke-linejoin: round; }
.f { fill: currentColor; }
.k { fill: var(--act2); stroke: currentColor; stroke-width: 2.03; }
path { transform-box: fill-box; transform-origin: center; }
</style>
