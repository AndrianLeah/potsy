<script setup lang="ts">
// The likeliest causes. On a phone the first is open and the others are a line each until tapped; on a computer they stand side by side.
import { computed, ref } from "vue"
import type { causes, Guess, Signs } from "../../../shared/diagnose.ts"
import { type Cause as Key, CURES } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { checkText, whyText } from "../../store/diagnose.ts"
import { nameOf } from "../../store/trouble.ts"
import { wide } from "../../wide.ts"
import { troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Button from "../Button.vue"
import Group from "../Group.vue"
import Link from "../Link.vue"
import Option from "../Option.vue"
import Beside from "./Beside.vue"
import Cause from "./Cause.vue"

const { plant, is, first, failed, signs, again } = defineProps<{ plant: Plant; about: string; parent: string; is: ReturnType<typeof causes>; first: Guess; signs: Signs; /** What was tried before, and did not help. */ failed?: Key; /** And it is plainly still there. */ still: boolean; /** And it got worse. */ worse: boolean; /** Others were said not to be it. */ again: boolean; early: boolean }>()
const emit = defineEmits<{ start: [cause: Key]; none: []; change: [] }>(), w = troubles.value!
/** Half as likely as the first, or less: ours. */
const LESS = 0.5
const all = computed(() => [first, ...is.others]), side = computed(() => wide.value && is.others.length > 0)
const levelOf = (g: Guess) => (g !== first ? (g.much < first.much * LESS ? w.levels.less : w.levels.maybe) : CURES[g.cause].fast && (g.said.length || g.seen.includes("streaks")) ? w.levels.fast : failed || again ? w.levels.now : w.levels.first)
const open = ref<Key[]>([])
const turn = (cause: Key) => { open.value = open.value.includes(cause) ? open.value.filter((c) => c !== cause) : [...open.value, cause] }
</script>

<template>
  <div class="page" :class="{ full: side }">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ still ? w.still : failed ? w.maybeElse : w.canBe }}</h1>
      <p class="lead">{{ about }}</p>
      <p v-if="failed">{{ still ? w.stillWhy(nameOf(failed)) : w.maybeElseWhy(nameOf(failed)) }}</p>
      <p v-if="still && CURES[failed!].quit">{{ w.quits[CURES[failed!].quit!] }}</p>
      <p v-if="worse">{{ w.worseWhy }}</p>
      <Cause v-if="!side" class="part" :title="w.causes[first.cause][0]" :level="levelOf(first)" likeliest :why="whyText(first, signs)" :sure="checkText(first.cause, plant)">
        <Button :aria-disabled="early || undefined" @click="emit('start', first.cause)">{{ w.start }}</Button>
      </Cause>
    </div>
    <div v-if="side" class="causes part">
      <Cause v-for="g in all" :key="g.cause" :title="w.causes[g.cause][0]" :level="levelOf(g)" :likeliest="g === first" :why="whyText(g, signs)" :sure="checkText(g.cause, plant)">
        <Button v-if="g === first" :aria-disabled="early || undefined" @click="emit('start', g.cause)">{{ w.start }}</Button>
        <Link v-else :aria-disabled="early || undefined" @click="emit('start', g.cause)">{{ w.itIs }}</Link>
      </Cause>
    </div>
    <div class="half">
      <Group v-if="!side && is.others.length" :title="w.also">
        <template v-for="g in is.others" :key="g.cause">
          <Option :title="w.causes[g.cause][0]" :detail="open.includes(g.cause) ? levelOf(g) : checkText(g.cause, plant)" :aria-expanded="open.includes(g.cause)" @click="turn(g.cause)" />
          <Cause v-if="open.includes(g.cause)" :why="whyText(g, signs)" :sure="checkText(g.cause, plant)"><Link :aria-disabled="early || undefined" @click="emit('start', g.cause)">{{ w.itIs }}</Link></Cause>
        </template>
      </Group>
      <Beside :plant="plant" :all="is.beside" :first="first.cause" />
      <Link :aria-disabled="early || undefined" @click="emit('none')">{{ w.noneOf }}</Link>
      <Link v-if="failed || again" @click="emit('change')">{{ w.lookAgain }}</Link>
    </div>
  </div>
</template>

<style scoped>
.causes { display: grid; grid-template-columns: repeat(var(--few), minmax(0, 1fr)); gap: var(--space-24); align-items: start; }
</style>
