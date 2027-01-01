<script setup lang="ts">
// One question, asked only because its answers lead to different causes.
import { computed } from "vue"
import { isSkip, isUnsure, type Question, type Said } from "../../../shared/diagnose.ts"
import type { Sign } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { inPot } from "../../store/trouble.ts"
import { first } from "../../when.ts"
import { troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Option from "../Option.vue"

const { plant, is, seen, orchid } = defineProps<{ plant: Plant; about: string; parent: string; is: Question; seen: readonly Sign[]; /** Its roots are in sight. */ orchid: boolean }>()
const emit = defineEmits<{ say: [word: Said] }>(), w = troubles.value!
const how = computed(() => (is.ask !== "roots" ? w.asks[is.ask][1] : orchid ? w.rootsOrchid : inPot(plant) ? w.asks.roots[1] : w.rootsGround))
/** Why it is asked, where it may seem odd. */
const because = computed(() => (is.ask === "soil" ? w.because.soil : is.ask === "roots" && seen.includes("wrinkled") ? w.because.roots : ""))
const text = (word: Said) => (isSkip(word) ? (isUnsure(word) ? w.unsure : w.none) : first(w.says[word])), hint = (word: Said) => (w.hints as Partial<Record<Said, string>>)[word]
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ w.asks[is.ask][0] }}</h1>
      <p class="lead">{{ how || about }}</p>
    </div>
    <div class="half far">
      <div class="part"><Option v-for="a in is.answers" :key="a" :title="text(a)" :detail="hint(a)" @click="emit('say', a)" /></div>
    </div>
    <div class="half">
      <p v-if="because" class="part">{{ because }}</p>
      <p class="nth" :class="{ part: !because }">{{ w.nth(is.nth, is.of) }}</p>
    </div>
  </div>
</template>

<style scoped>
.nth { font: var(--small); }
</style>
