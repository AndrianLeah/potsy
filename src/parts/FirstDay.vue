<script setup lang="ts">
// In place of a list, as long as there is no plant.
import { ref } from "vue"
import { useRouter } from "vue-router"
import { addPhotos } from "../store/adding.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Camera from "./Camera.vue"

const router = useRouter(), camera = ref<InstanceType<typeof Camera>>()
function photographed(files: File[]): void { void addPhotos(files); void router.push("/add/names") }
</script>

<template>
  <div class="page">
    <p>{{ t.firstDay }}</p>
    <Camera ref="camera" from="camera" @photos="photographed" />
    <Button @click="camera!.open()">{{ t.photograph }}</Button>
    <Button second @click="router.push('/add')">{{ t.searchName }}</Button>
  </div>
</template>

<style scoped>
p { margin: var(--space-12) 0 var(--space-8); font: var(--lead); color: var(--ink2); }
</style>
