<script setup lang="ts">
import type { Drawing } from "../../shared/drawings.ts"
import { drawings } from "./drawings.ts"

defineProps<{ name: Drawing }>()
</script>

<template>
  <svg viewBox="0 0 72 72" stroke-linecap="round" stroke-linejoin="round" :data-drawing="name" :style="{ background: drawings[name].ground }">
    <g :transform="drawings[name].move"><component :is="tag" v-for="([tag, is], i) in drawings[name].shapes" :key="i" v-bind="is" /></g>
  </svg>
</template>
