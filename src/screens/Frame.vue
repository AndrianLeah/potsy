<script setup lang="ts">
// A photo on its way to be one's picture: what is in the circle is what everyone will see.
import { computed, onMounted, onUnmounted, ref, shallowRef, watchEffect } from "vue"
import { useRouter } from "vue-router"
import { goBack } from "../back.ts"
import { device } from "../device.ts"
import { follow } from "../fingers.ts"
import { MOST, moved, type Size, spread, square, START, zoomed } from "../frame.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Tool from "../parts/Tool.vue"
import { take, taking, use } from "../store/picture.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), parent = `/family/${id}`
// opened by its address there is no photo, and nobody chooses for someone else
if (!taking.value || id !== session.me?.id) goBack(router, parent)
onUnmounted(() => { taking.value = undefined })

const area = ref<HTMLElement>(), hole = ref<HTMLElement>(), camera = ref<InstanceType<typeof Camera>>()
/** Known once the photo is open. */
const size = shallowRef<Size>(), frame = shallowRef(START), url = ref<string>()
watchEffect((over) => {
  if (!taking.value) return
  const now = URL.createObjectURL(taking.value)
  url.value = now; size.value = undefined; frame.value = START
  over(() => URL.revokeObjectURL(now))
})
const style = computed(() => {
  if (!size.value) return { visibility: "hidden" as const }
  const { width, height } = spread(size.value), { x, y, zoom } = frame.value
  return { width: `${width * 100}%`, height: `${height * 100}%`, transform: `translate(${(x / width) * 100 - 50}%, ${(y / height) * 100 - 50}%) scale(${zoom})` }
})
/** In widths of the window. */
function move(x: number, y: number): void { if (size.value) frame.value = moved(frame.value, x, y, size.value) }
function enlarge(to: number, x = 0, y = 0): void { if (size.value) frame.value = zoomed(frame.value, to, { x, y }, size.value) }
const STEP = 0.05, MORE = 1.2, ARROWS: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }
function key(e: KeyboardEvent): void {
  // those of the browser
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const arrow = ARROWS[e.key], by = ({ "+": MORE, "=": MORE, "-": 1 / MORE } as Record<string, number>)[e.key]
  if (arrow) move(...arrow); else if (by) enlarge(frame.value.zoom * by); else return
  e.preventDefault()
}
onMounted(() => {
  const wide = () => hole.value!.clientWidth
  if (area.value) follow(area.value, { move: (x, y) => move(x / wide(), y / wide()), zoom: (by, x, y) => enlarge(frame.value.zoom * by, x / wide(), y / wide()) })
})

let file: File | undefined
const { wrong: closed, busy: opening, send: another } = useSend(() => take(file!))
const { wrong, busy, send } = useSend(async () => { if (!size.value) return; await use(square(frame.value, size.value)); goBack(router, parent) })
</script>

<template>
  <div v-if="taking" class="page framing">
    <Bar :to="parent" />
    <h1 id="framing">{{ t.picture.move }}</h1>
    <p class="lead">{{ device === "computer" ? t.picture.dragBar : t.picture.drag }}</p>
    <div ref="area" class="area" role="application" aria-labelledby="framing" tabindex="0" @keydown="key">
      <div class="window"><img :src="url" :style="style" alt="" draggable="false" @load="size = { width: ($event.target as HTMLImageElement).naturalWidth, height: ($event.target as HTMLImageElement).naturalHeight }" /></div>
      <div ref="hole" class="window hole" />
    </div>
    <div class="zoom">
      <Tool name="less" :label="t.picture.smaller" @click="enlarge(frame.zoom / MORE)" />
      <input type="range" min="1" :max="MOST" step="any" :value="frame.zoom" aria-labelledby="framing" @input="enlarge(Number(($event.target as HTMLInputElement).value))" />
      <Tool name="add" :label="t.picture.larger" @click="enlarge(frame.zoom * MORE)" />
    </div>
    <p v-if="wrong || closed" role="alert">{{ wrong || closed }}</p>
    <div class="do part">
      <Button :busy="busy" @click="closed = ''; send()">{{ t.picture.use }}</Button>
      <Button second :busy="opening" @click="camera!.open()">{{ t.picture.other }}</Button>
    </div>
    <Camera ref="camera" from="either" @photos="file = $event[0]; wrong = ''; another()" />
  </div>
</template>

<style scoped>
/* over the whole width of a phone; the page does not scroll under the finger that moves the photo */
.area { position: relative; margin-inline: calc(-1 * var(--space-16)); aspect-ratio: 1; contain: paint; touch-action: none; user-select: none; cursor: grab; background: var(--act2); }
.area:active { cursor: grabbing; }
/* drawn over the photo, which would cover an outline */
.area:focus-visible { outline: none; }
.area:focus-visible::after { content: ""; position: absolute; inset: 0; border: 3px solid var(--water); pointer-events: none; }
.window { position: absolute; top: var(--space-24); bottom: var(--space-24); left: 50%; aspect-ratio: 1; transform: translateX(-50%); }
.window img { position: absolute; top: 50%; left: 50%; max-width: none; will-change: transform; }
.hole { border-radius: 50%; box-shadow: 0 0 0 2px var(--white), 0 0 0 100vmax var(--shade); }
.zoom { display: flex; align-items: center; gap: var(--space-8); }
.zoom input { flex: 1; min-width: 0; height: 44px; margin: 0; accent-color: var(--act); }
.do { display: grid; gap: var(--space-12); }
/* on its side the photo stands at the left, as high as the screen */
@media (min-width: 640px) and (height < 500px) {
  .area:focus-visible::after { border-radius: var(--corner); }
  :global(main:has(> .framing)) { max-width: var(--broad); }
  main > .page.framing { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: repeat(6, auto) 1fr; column-gap: var(--space-24); max-width: none; }
  .framing > * { grid-column: 2; }
  .framing > .area { grid-area: 1 / 1 / -1 / 2; align-self: start; height: min(340px, 100dvh - 2 * var(--space-24)); margin: 0; border-radius: var(--corner); }
  .window { top: var(--space-16); bottom: var(--space-16); }
}
@media (min-width: 720px) and (min-height: 500px) {
  .area:focus-visible::after { border-radius: var(--corner); }
  /* and all that is under it is on the screen too */
  .area { height: min(440px, max(240px, 100dvh - 360px)); margin: 0; aspect-ratio: auto; border-radius: var(--corner); }
  .do { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
