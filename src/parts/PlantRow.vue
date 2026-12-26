<script setup lang="ts">
import type { Plant } from "../../shared/types.ts"
import { markOf, when } from "../store/home.ts"
import { looks, today } from "../store/today.ts"
import { t } from "../words/index.ts"
import Mark from "./Mark.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"

defineProps<{ plant: Plant; /** In place of the day to check it. */ detail?: string }>()
</script>

<template>
  <Row :title="plant.name" :detail="detail ?? t.checkOn(...when.on(looks.get(plant.id)!.due, today))" :to="`/plant/${plant.id}`">
    <template #picture><Photo :id="plant.photo" :of="plant.id"><Mark v-if="markOf(plant.id)" :kind="markOf(plant.id)!" /></Photo></template>
  </Row>
</template>
