<script setup lang="ts">
import { cheer } from "../effects.ts"

/** The little pot: one leaf per step, a flower at the fifth. */
defineProps<{ step: 0 | 1 | 2 | 3 | 4 | 5 }>()
const TOP = [50, 40, 32, 24, 18, 14], PETALS = [[31, 5.5], [38, 10.6], [35.4, 18.6], [26.6, 18.6], [24, 10.6]]
const LEAVES = [["M31 50 C20 51 14 45 13 36 C24 35 31 41 31 50 Z", "--leaf"], ["M30 42 C30 32 37 27 48 27 C49 37 41 43 30 42 Z", "--act"], ["M31 31 C22 31 17 26 17 18 C26 18 31 23 31 31 Z", "--act"]]
</script>

<template>
  <svg class="pot" viewBox="14 0 48 82" aria-hidden="true" @click="cheer($event.currentTarget as Element)">
    <path :d="`M31 58 C31 52 30 46 31 ${TOP[step]}`" class="line" stroke="var(--leaf)" stroke-width="3.6" />
    <path v-for="([d, colour]) in LEAVES.slice(0, step)" :key="d" :d="d" :fill="`var(${colour})`" />
    <template v-if="step === 5">
      <circle v-for="([x, y]) in PETALS" :key="x" :cx="x" :cy="y" r="5" fill="var(--bloom)" />
      <circle cx="31" cy="12.8" r="4.4" fill="var(--sun)" />
    </template>
    <path d="M14 57 L48 57 L45.4 76.6 C45 79.2 43 81 40.5 81 L21.5 81 C19 81 17 79.2 16.6 76.6 Z" fill="var(--pot)" />
    <circle cx="25.5" cy="67" r="1.9" fill="var(--potInk)" /><circle cx="36.5" cy="67" r="1.9" fill="var(--potInk)" />
    <path d="M28.2 71.2 C30 73 32 73 33.8 71.2" class="line" stroke="var(--potInk)" stroke-width="1.7" />
  </svg>
</template>

<style scoped>
.pot { display: block; width: 48px; height: 82px; overflow: visible; transform-origin: 50% 100%; }
.line { fill: none; stroke-linecap: round; }
</style>
