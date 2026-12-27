<script setup lang="ts">
import { computed } from "vue"
import Photo from "./Photo.vue"

const { photos } = defineProps<{ /** Of these the first four, or two, or one. */ photos: string[] }>()
const some = computed(() => photos.slice(0, photos.length > 3 ? 4 : photos.length > 1 ? 2 : 1))
</script>

<template>
  <span class="mosaic" :class="{ one: some.length === 1 }"><Photo v-for="id in some" :id="id" :key="id" /></span>
</template>

<style scoped>
.mosaic { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: var(--space-4); width: 100%; aspect-ratio: 4 / 3; border-radius: var(--corner); overflow: hidden; }
.one { grid-template-columns: minmax(0, 1fr); }
.mosaic > .photo { width: auto; height: auto; border-radius: 0; }
.mosaic :deep(img) { position: absolute; inset: 0; border-radius: 0; }
</style>
