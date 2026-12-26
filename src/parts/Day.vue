<script setup lang="ts">
// One day of the soil: a drop as full as the pot, a sprout on the day of the water.
import type { SoilDay } from "../../shared/pot.ts"

const { soil } = defineProps<{ soil: SoilDay["soil"]; name: [string, string]; today: boolean }>()
/** From where the drop is full, counted from its top, on a height of 26. */
const FROM = { full: 0, half: 12, low: 18.5, check: 26, dry: 26, watered: 26 }
const DROP = "M12 1.5 C12 1.5 3.5 10.6 3.5 16 C3.5 20.7 7.3 24.5 12 24.5 C16.7 24.5 20.5 20.7 20.5 16 C20.5 10.6 12 1.5 12 1.5 Z"
</script>

<template>
  <li :data-soil="soil" :aria-current="today ? 'date' : undefined">
    <svg v-if="soil === 'watered'" viewBox="0 0 34 30" aria-hidden="true"><path class="stem" d="M17 29 C17 22 17 18 17 14" /><path class="l" d="M17 16 C8 17 3 12 2 4 C11 3 17 8 17 16 Z" /><path class="r" d="M17 14 C16 6 21 1 31 1 C32 10 26 15 17 14 Z" /></svg>
    <svg v-else viewBox="0 0 24 26" aria-hidden="true"><path v-if="FROM[soil] < 26" class="water" :d="DROP" :style="{ clipPath: `inset(${FROM[soil] / 23 * 100}% 0 0 0)` }" /><path class="edge" :d="DROP" /></svg>
    <span>{{ name[0] }}<br />{{ name[1] }}</span>
  </li>
</template>

<style scoped>
li { flex: 1; min-width: 0; max-width: 56px; padding: var(--space-12) 0 var(--space-8); display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: var(--space-4); border-radius: var(--corner); color: var(--ink2); }
[data-soil="check"] { background: var(--act2); color: var(--onAct2); }
svg { width: 28px; height: 28px; overflow: visible; }
.edge { fill: none; stroke: var(--water); stroke-width: 2; }
.water { fill: var(--water); transform-box: fill-box; }
.stem { fill: none; stroke: var(--leaf); stroke-width: 3; stroke-linecap: round; }
.l { fill: var(--leaf); }
.r { fill: var(--act); }
span { font: var(--tab); font-weight: 400; letter-spacing: -.01em; text-align: center; white-space: nowrap; }
[aria-current] span { font-weight: 700; color: var(--ink); }
[aria-current][data-soil="check"] span { color: var(--onAct2); }
</style>
