<script setup lang="ts">
/** On the photo for some hours after an answer: a sprout when it had water, a sleeping drop when it could wait. */
defineProps<{ kind: "watered" | "moist" }>()
</script>

<template>
  <svg v-if="kind === 'watered'" class="mark sprout" viewBox="0 0 34 30" aria-hidden="true">
    <path d="M17 29 C17 22 17 18 17 14" class="stem" />
    <path class="l" d="M17 16 C8 17 3 12 2 4 C11 3 17 8 17 16 Z" /><path class="r" d="M17 14 C16 6 21 1 31 1 C32 10 26 15 17 14 Z" />
  </svg>
  <svg v-else class="mark nap" viewBox="0 0 24 26" aria-hidden="true">
    <path class="body" d="M12 1.5 C12 1.5 3.5 10.6 3.5 16 C3.5 20.7 7.3 24.5 12 24.5 C16.7 24.5 20.5 20.7 20.5 16 C20.5 10.6 12 1.5 12 1.5 Z" />
    <path class="eyes" d="M7.6 16.4 C8.7 17.5 9.6 17.5 10.6 16.4 M13.4 16.4 C14.5 17.5 15.4 17.5 16.4 16.4" />
  </svg>
</template>

<style scoped>
.mark { position: absolute; overflow: visible; pointer-events: none; transform-origin: 50% 100%; }
.sprout { top: -17px; right: -9px; width: 34px; height: 30px; }
.nap { top: -10px; right: -9px; width: 25px; height: 27px; }
.large .sprout { top: -14px; right: 14px; width: 78px; height: 69px; }
.large .nap { top: -14px; right: 12px; width: 52px; height: 56px; }
path { transform-box: fill-box; }
.stem { fill: none; stroke: var(--leaf); stroke-width: 3; stroke-linecap: round; }
.l { fill: var(--leaf); transform-origin: 100% 100%; }
.r { fill: var(--act); transform-origin: 0 100%; }
.body { fill: var(--water); stroke: var(--ground); stroke-width: 2; }
.eyes { fill: none; stroke: var(--white); stroke-width: 1.7; stroke-linecap: round; }
</style>
