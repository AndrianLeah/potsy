<script setup lang="ts">
// The cure is over: is it better? If not, on to the next cause, without asking again what was seen.
import type { Case } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { sinceText } from "../../store/trouble.ts"
import { troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Button from "../Button.vue"

defineProps<{ plant: Plant; parent: string; is: Case; early: boolean }>()
const emit = defineEmits<{ over: []; same: [worse: boolean] }>(), w = troubles.value!
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ w.isBetter(plant.name) }}</h1>
      <p class="lead">{{ sinceText(is) }}</p>
      <p>{{ w.newLeaves }}</p>
    </div>
    <div class="half">
      <Button class="part" :aria-disabled="early || undefined" @click="emit('over')">{{ w.better }}</Button>
      <Button second :aria-disabled="early || undefined" @click="emit('same', false)">{{ w.same }}</Button>
      <Button second :aria-disabled="early || undefined" @click="emit('same', true)">{{ w.worse }}</Button>
    </div>
  </div>
</template>
