<script setup lang="ts">
import { t } from "../words/index.ts"

defineProps<{ pin: string }>()
</script>

<template>
  <div class="pin"><b>{{ pin ? `${pin.slice(0, 3)} ${pin.slice(3)}` : "··· ···" }}</b><span>{{ t.pinValid }}</span></div>
</template>

<style scoped>
.pin { display: flex; flex-direction: column; align-items: center; gap: var(--space-4); padding: var(--space-16); border-radius: var(--corner); background: var(--act2); color: var(--onAct2); }
b { font: var(--title); font-feature-settings: "tnum"; }
</style>
