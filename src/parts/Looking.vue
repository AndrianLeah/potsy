<script setup lang="ts">
import { t } from "../words/index.ts"
</script>

<template>
  <!-- On a photo while the app looks for the plant in it: a magnifying glass that wanders over it, looking around. -->
  <span class="looking" role="status" :aria-label="t.lookingFor">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path class="stick" d="M26.5 26.5 L35 35" />
      <circle class="glass" cx="17" cy="17" r="13" />
      <g class="eyes"><circle cx="12.6" cy="16" r="2" /><circle cx="21.4" cy="16" r="2" /></g>
      <path class="mouth" d="M14.6 21.4 C16 22.8 18 22.8 19.4 21.4" />
    </svg>
  </span>
</template>

<style scoped>
.looking { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; border-radius: var(--corner); background: var(--shade); }
svg { width: 60%; max-width: 96px; overflow: visible; animation: wander 3.2s ease-in-out infinite; }
.stick { fill: none; stroke: var(--sun); stroke-width: 5; stroke-linecap: round; }
.glass { fill: var(--white); stroke: var(--sun); stroke-width: 3; }
.eyes { fill: var(--potInk); transform-box: fill-box; transform-origin: center; animation: peek 3.2s ease-in-out infinite; }
.mouth { fill: none; stroke: var(--potInk); stroke-width: 1.8; stroke-linecap: round; }
@keyframes wander {
  0%, 100% { transform: translate(-24%, -10%) rotate(-10deg); }
  25% { transform: translate(18%, -20%) rotate(8deg); }
  50% { transform: translate(26%, 14%) rotate(12deg); }
  75% { transform: translate(-14%, 20%) rotate(-6deg); }
}
/* it looks where it goes, and blinks */
@keyframes peek {
  0%, 100% { transform: translateX(2px); }
  25% { transform: translate(2px, 1px); }
  46% { transform: translate(-1px, 1px); }
  49% { transform: translate(-1px, 1px) scaleY(.1); }
  52% { transform: translate(-2px, 1px); }
  75% { transform: translate(-2px, -1px); }
}
</style>
