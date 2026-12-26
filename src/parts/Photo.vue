<script setup lang="ts">
import { onUnmounted, ref, watch } from "vue"
import { now } from "../store/home.ts"
import { photoUrl } from "../store/photos.ts"
import { online } from "../store/sync.ts"
import Icon from "./Icon.vue"

const { id, large } = defineProps<{ id: string | null; large?: boolean }>()
const url = ref<string>()
let again = 0, of = ""
async function load(): Promise<void> {
  clearTimeout(again)
  if (id !== of) { of = id ?? ""; url.value = undefined }
  if (!id || url.value) return
  const wanted = id, got = await photoUrl(id, !large)
  if (wanted !== id) return
  // the row of a new plant travels before its photo: it will be there in a moment
  if (got) url.value = got
  else again = window.setTimeout(load, 5000)
}
watch([() => id, now, online], load, { immediate: true })
onUnmounted(() => { clearTimeout(again) })
</script>

<template>
  <span class="photo" :class="{ large }"><img v-if="url" :src="url" alt="" /><Icon v-else name="plants" /><slot /></span>
</template>

<style scoped>
.photo { position: relative; flex: none; display: grid; place-items: center; width: 60px; height: 60px; border-radius: var(--corner); background: var(--act2); color: var(--act); }
img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: var(--corner); }
.large { width: 100%; height: auto; aspect-ratio: 358 / 250; }
.large img { position: absolute; inset: 0; }
.large > .icon { width: 52px; height: 52px; }
</style>
