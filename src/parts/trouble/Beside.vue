<script setup lang="ts">
// Insects that are there too, but are not why the plant is unwell: each has a cure of its own.
import type { Guess } from "../../../shared/diagnose.ts"
import { type Cause, noteOf } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { checkText } from "../../store/diagnose.ts"
import { say, useDone } from "../../store/done.ts"
import { casesOf, nameOf } from "../../store/trouble.ts"
import { inside } from "../../when.ts"
import { lang, t, troubles } from "../../words/index.ts"
import Group from "../Group.vue"
import Link from "../Link.vue"
import Row from "../Row.vue"

const { plant, first } = defineProps<{ plant: Plant; all: readonly Guess[]; /** The likeliest cause. */ first: Cause }>()
const w = troubles.value!, { done, early, tell, undo } = useDone()
/** They live in soil that stays wet, and go with it. */
const passes = (cause: Cause) => cause === "gnats" && (first === "wet" || first === "rot" || first === "bigpot")
const text = (cause: Cause) => w.inCure(inside(lang, nameOf(cause))), said = (cause: Cause) => done.value.find((d) => d.key === cause), open = (cause: Cause) => casesOf(plant.id).some((c) => c.cause === cause)
function start({ cause }: Guess, note: string): void { const [is, back] = say(plant.id, "trouble", note); tell({ key: cause, icon: "insect", text: text(cause), is: [is], back: [back] }) }
</script>

<template>
  <Group v-if="all.length" :title="w.beside">
    <template v-for="g in all" :key="g.cause">
      <Row v-if="said(g.cause)" icon="insect" :title="text(g.cause)"><Link :aria-disabled="early || undefined" @click="undo(said(g.cause)!)">{{ t.undo }}</Link></Row>
      <Row v-else-if="open(g.cause)" icon="insect" :title="text(g.cause)" :detail="checkText(g.cause, plant)" />
      <Row v-else icon="insect" :title="w.causes[g.cause][0]" :detail="passes(g.cause) ? w.passes : checkText(g.cause, plant)"><Link v-if="!passes(g.cause)" :aria-disabled="early || undefined" @click="start(g, noteOf(g.seen, [], g.cause))">{{ w.start }}</Link></Row>
    </template>
  </Group>
</template>
