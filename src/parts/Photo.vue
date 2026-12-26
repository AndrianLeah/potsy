<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue"
import { now } from "../store/home.ts"
import { photoNow, photoUrl } from "../store/photos.ts"
import { online } from "../store/sync.ts"
import Icon from "./Icon.vue"

const { id, large } = defineProps<{ id: string | null; large?: boolean; /** The plant it belongs to: between the list and its page the photo grows. */ of?: string }>()
const url = ref<string>()
let again = 0
async function load(): Promise<void> {
  clearTimeout(again)
  const wanted = id
  // the small one, already here, stands in for the large one
  url.value = wanted ? photoNow(wanted, !large) ?? photoNow(wanted, true) : undefined
  if (!wanted || photoNow(wanted, !large)) return
  const got = await photoUrl(wanted, !large)
  if (wanted !== id) return
  // the row of a new plant travels before its photo: it will be there in a moment
  if (got) url.value = got
  else again = window.setTimeout(load, 5000)
}
watch([() => id, now, online], load, { immediate: true })
onUnmounted(() => { clearTimeout(again) })
</script>

<template>
  <span class="photo" :class="{ large }" :data-plant="of"><img v-if="url" :src="url" alt="" /><Icon v-else :name="large ? 'camera' : 'plants'" /><slot /></span>
</template>

<style scoped>
.photo { position: relative; flex: none; display: grid; place-items: center; width: 60px; height: 60px; border-radius: var(--corner); background: var(--act2); color: var(--act); }
img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
.large { width: 100%; height: auto; aspect-ratio: 358 / 250; }
.large img { position: absolute; inset: 0; }
.large > .icon { width: 44px; height: 44px; }
</style>
