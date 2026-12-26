<script setup lang="ts">
import type { Plant } from "../../shared/types.ts"
import { lastWater, markOf } from "../store/home.ts"
import { first } from "../when.ts"
import Mark from "./Mark.vue"
import Photo from "./Photo.vue"
import Row from "./Row.vue"

defineProps<{ plant: Plant }>()
</script>

<template>
  <Row :title="plant.name" :detail="first(lastWater(plant.id))" :to="`/plant/${plant.id}`">
    <template #picture><Photo :id="plant.photo" :of="plant.id"><Mark v-if="markOf(plant.id)" :kind="markOf(plant.id)!" /></Photo></template>
  </Row>
</template>
