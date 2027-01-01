<script setup lang="ts">
// The two that are not treated like the others: what is no trouble at all, and a beetle that has to be reported. Or nothing that is known fits what was seen.
import { computed } from "vue"
import type { causes, Guess } from "../../../shared/diagnose.ts"
import { CURES } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { checkText } from "../../store/diagnose.ts"
import { REPORT } from "../../store/trouble.ts"
import { troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Button from "../Button.vue"
import Group from "../Group.vue"
import Link from "../Link.vue"
import Row from "../Row.vue"
import Beside from "./Beside.vue"
import Cause from "./Cause.vue"

const { guess } = defineProps<{ plant: Plant; about: string; parent: string; is: ReturnType<typeof causes>; /** Nothing: the app does not know. */ guess?: Guess; early: boolean }>()
const emit = defineEmits<{ start: []; not: []; leave: []; change: [] }>(), w = troubles.value!
const report = computed(() => !!guess && !!CURES[guess.cause].report), why = computed(() => (guess ? (w.fineWhy as Partial<Record<string, string>>)[guess.cause] : w.unknownWhy))
const tell = () => { window.open(REPORT, "_blank", "noopener") }
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ !guess ? w.unknown : report ? w.causes[guess.cause][0] : w.fine }}</h1>
      <p class="lead">{{ about }}</p>
      <p v-if="why">{{ why }}</p>
      <Cause v-if="guess" :sure="checkText(guess.cause, plant)" :matters="report ? w.mattersWhy : undefined" />
    </div>
    <div class="half">
      <template v-if="report">
        <Button class="part" @click="tell">{{ w.report }}</Button>
        <Button second :aria-disabled="early || undefined" @click="emit('not')">{{ w.notIt }}</Button>
        <Link :aria-disabled="early || undefined" @click="emit('start')">{{ w.start }}</Link>
      </template>
      <template v-else-if="guess">
        <Button class="part" :aria-disabled="early || undefined" @click="emit('leave')">{{ w.ok }}</Button>
        <Button second :aria-disabled="early || undefined" @click="emit('not')">{{ w.notSo }}</Button>
      </template>
      <Group v-else :title="w.canDo">
        <Row icon="search" :title="w.lookAgain" :detail="w.lookAgainAbout"><Link @click="emit('change')">{{ w.change }}</Link></Row>
        <Row icon="leaf" :title="w.nursery" :detail="w.nurseryAbout" />
      </Group>
      <Beside v-if="guess" :plant="plant" :all="is.beside" :first="guess.cause" />
    </div>
  </div>
</template>
