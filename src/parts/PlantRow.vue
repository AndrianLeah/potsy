<script setup lang="ts">
import { computed } from "vue"
import type { Plant } from "../../shared/types.ts"
import { lastOf, now, when } from "../store/home.ts"
import { t } from "../words/index.ts"
import { first } from "../when.ts"
import Row from "./Row.vue"

const { plant } = defineProps<{ plant: Plant }>()
const detail = computed(() => { const water = lastOf(plant.id, "watered"); return first(water ? t.wateredWhen(when.ago(water.at, now.value)) : t.notYet) })
</script>

<template>
  <Row icon="plants" :title="plant.name" :detail="detail" :to="`/plant/${plant.id}`" />
</template>
