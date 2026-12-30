<script setup lang="ts">
// The picture of a person: their photo, a drawing, or the first letter of the name. The name stands beside it, so for whoever listens it is nothing.
import { computed, ref, watch } from "vue"
import { isDrawing } from "../../shared/drawings.ts"
import { urlNow, urlOf } from "../store/files.ts"
import { portrait } from "../store/picture.ts"
import { heard } from "../store/sync.ts"
import Drawing from "./Drawing.vue"

const { name, picture = null } = defineProps<{ name: string; picture?: string | null; size?: "small" | "large" }>()
const url = ref<string>(), at = computed(() => (picture && !isDrawing(picture) ? portrait(picture) : undefined))
async function load(): Promise<void> {
  const wanted = at.value
  url.value = wanted && urlNow(wanted)
  if (!wanted || url.value) return
  const got = await urlOf(wanted)
  if (wanted === at.value) url.value = got
}
// one that could not be had is asked for again after every exchange
watch([at, heard], load, { immediate: true })
</script>

<template>
  <span class="avatar" :class="size" aria-hidden="true"><Drawing v-if="isDrawing(picture)" :name="picture" /><img v-else-if="url" :src="url" alt="" /><b v-else>{{ [...name][0]?.toUpperCase() }}</b></span>
</template>

<style scoped>
.avatar { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; overflow: hidden; background: var(--act2); font: var(--strong); color: var(--onAct2); }
.avatar > :is(svg, img) { display: block; width: 100%; height: 100%; object-fit: cover; }
b { font: inherit; }
.small { width: 20px; height: 20px; font: var(--tab); }
.large { width: 80px; height: 80px; font: var(--title); }
</style>
