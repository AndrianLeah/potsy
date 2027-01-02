<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { Notice } from "../../shared/notices.ts"
import { POP } from "../effects.ts"
import Actor from "./Actor.vue"
import { light, rowOf } from "./row.ts"
import { play, type Playing } from "./scenes.ts"

// One that passes: the page stays in sight and can be touched, and a reader hears nothing, because the row is there.
const { notice, others, day } = defineProps<{ notice: Notice; /** Not seen yet either: only their rows light. */ others: Notice[]; day: boolean }>()
const emit = defineEmits<{ end: [] }>()
const canvas = ref<HTMLCanvasElement>(), hole = ref<HTMLElement>(), pot = ref<InstanceType<typeof Actor>>()
let playing: Playing | undefined, lit = 0
onMounted(() => {
  const nav = document.querySelector("nav")?.getBoundingClientRect()
  // it comes up from behind the menu of a phone
  if (nav && nav.top > innerHeight / 2) hole.value!.style.bottom = `${innerHeight - nav.top}px`
  ;(pot.value!.$el as Element).animate([{ translate: "0 130%", easing: POP }, { translate: "0 0", offset: 0.2, easing: "linear" }, { translate: "0 0", offset: 0.84, easing: "ease-in" }, { translate: "0 130%" }], { duration: 3000, delay: 250, fill: "both" })
  playing = play(canvas.value!, notice.kind, { calm: false, dark: document.documentElement.dataset.look === "dark", day, say: undefined, row: () => rowOf(notice)?.getBoundingClientRect() }, () => emit("end"))
  lit = window.setTimeout(() => { light(notice, ...others) }, 400)
})
onBeforeUnmount(() => { clearTimeout(lit); playing?.stop() })
</script>

<template>
  <div class="peek" :class="notice.kind" aria-hidden="true">
    <div v-if="notice.kind === 'snow'" class="tint" />
    <canvas ref="canvas" />
    <div ref="hole" class="hole"><Actor ref="pot" :kind="notice.kind" /></div>
  </div>
</template>

<style scoped>
.peek { position: fixed; z-index: 2; inset: 0; overflow: hidden; pointer-events: none; }
canvas { position: absolute; left: 0; top: 0; }
/* the water, and the flakes, pass before the pot */
:is(.snow, .soak) canvas { z-index: 1; }
.hole { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: center; align-items: flex-end; height: 260px; overflow: hidden; }
/* a wintry sky behind the flakes, which are white on a white page */
.tint { position: absolute; inset: 0; background: linear-gradient(#6E9BCF, #A9C7E8); opacity: 0; animation: veil 3.8s; }
:root[data-look="dark"] .tint { background: linear-gradient(#5C7FA8, #2B3C52); }
@keyframes veil { 12%, 86% { opacity: .55; } }
</style>
