<script setup lang="ts">
// The day something was done. The phone's own calendar opens on the field.
import { computed, ref } from "vue"
import { dayNumber, isoDay } from "../../shared/day.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Field from "./Field.vue"
import Link from "./Link.vue"
import Sheet from "./Sheet.vue"

const { day, min, max } = defineProps<{ title: string; day?: number; min?: number; max?: number; /** What a link says that takes the day away. */ none?: string }>()
const emit = defineEmits<{ close: []; choose: [day: number | undefined] }>()
const text = ref(day === undefined ? "" : isoDay(day)), chosen = computed(() => (text.value ? dayNumber(text.value) : NaN))
const wrong = computed(() => Number.isNaN(chosen.value) || (min !== undefined && chosen.value < min) || (max !== undefined && chosen.value > max))
</script>

<template>
  <Sheet :title="title" @close="emit('close')">
    <form class="page" @submit.prevent="wrong || emit('choose', chosen)">
      <Field v-model="text" type="date" :label="t.dayAsk" above icon="today" :min="min === undefined ? undefined : isoDay(min)" :max="max === undefined ? undefined : isoDay(max)" required />
      <Button :busy="wrong">{{ t.save }}</Button>
      <Link v-if="none && day !== undefined" type="button" @click="emit('choose', undefined)">{{ none }}</Link>
    </form>
  </Sheet>
</template>

<style scoped>
form { padding-top: var(--space-8); }
</style>
