<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue"
import { photoNow, photoUrl } from "../store/photos.ts"
import { online } from "../store/sync.ts"
import { wide } from "../wide.ts"
import Icon from "./Icon.vue"

const { id, large } = defineProps<{ id: string | null; large?: boolean; /** The plant it belongs to: between the list and its page the photo grows. */ of?: string }>()
const url = ref<string>(), box = ref<HTMLElement>()
/** The small one is 240 dots wide: over the whole width of a card it would be blurred. */
const sharp = () => large || (wide.value && box.value !== undefined && box.value.clientWidth * devicePixelRatio > 200)
let again = 0, pause = 5000
async function load(): Promise<void> {
  clearTimeout(again)
  const wanted = id, full = sharp()
  // the small one, already here, stands in for the large one
  url.value = wanted ? photoNow(wanted, !full) ?? photoNow(wanted, true) : undefined
  if (!wanted || photoNow(wanted, !full)) return
  const got = await photoUrl(wanted, !full)
  if (wanted !== id) return
  // the sharp one may be here before the small one, and stays
  if (got) { if (full || !sharp() || !url.value) url.value = got }
  // the row of a new plant travels before its photo: it will be there in a moment. If it is not, less and less often
  else { clearTimeout(again); again = window.setTimeout(load, pause); pause = Math.min(pause * 2, 3_600_000) }
}
watch([() => id, online, wide], () => { pause = 5000; void load() }, { immediate: true, flush: "post" })
// how wide it is can be told only now
onMounted(() => { if (!large && sharp()) void load() })
onUnmounted(() => { clearTimeout(again) })
</script>

<template>
  <span ref="box" class="photo" :class="{ large }" :data-plant="of"><img v-if="url" :src="url" alt="" /><Icon v-else :name="large ? 'camera' : 'plants'" /><slot /></span>
</template>

<style scoped>
/* upright, as most photos of plants are */
.photo { position: relative; flex: none; display: grid; place-items: center; width: 56px; height: 72px; border-radius: var(--corner); background: var(--act2); color: var(--act); }
/* the same shape, smaller: a phone on its side has little height */
@media (min-width: 640px) and (height < 500px) { .photo { width: 44px; height: 56px; } }
/* out of the grid: inside it an upright photo would make its row, and itself, taller than the box */
img { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
.large { width: 100%; height: auto; aspect-ratio: 358 / 250; }
.large > .icon { width: 44px; height: 44px; }
</style>
