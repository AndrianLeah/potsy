<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { Kind } from "../../shared/notices.ts"
import { calm } from "../effects.ts"
import { live, pot } from "./mascot.ts"

// the little pot of the app's icon, as this warning makes it feel
const { kind } = defineProps<{ kind: Kind }>(), svg = ref<SVGElement>()
let still: (() => void) | undefined
onMounted(() => { if (!calm()) still = live(svg.value!, kind) })
onBeforeUnmount(() => still?.())
</script>

<template>
  <svg ref="svg" class="pot" viewBox="0 0 312 356" aria-hidden="true" v-html="pot(kind)" />
</template>

<style scoped>
.pot { flex: none; width: 112px; height: 128px; overflow: visible; transform-origin: 50% 100%; }
.pot :deep(:is(.l1, .l2, .face, .mouth, .tail, .sweat, .plug, .case, .glass, .plaster, .cap, .kid, .shade)) { transform-box: fill-box; }
@media (min-width: 720px) and (min-height: 500px) { .pot { width: 168px; height: 192px; } }
</style>
