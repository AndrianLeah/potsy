<script setup lang="ts">
// "Something wrong?": all that one sees, the questions that decide, the likeliest causes, and the cure. Each step is an address, so that going back is one step.
import { computed, nextTick, shallowRef, watch, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { causes, isSaid, nextQuestion, type Said } from "../../shared/diagnose.ts"
import { type Case, type Cause, CURES, isCause, isSign, noteOf, type Sign } from "../../shared/trouble.ts"
import { buzz } from "../effects.ts"
import Alone from "../parts/trouble/Alone.vue"
import Better from "../parts/trouble/Better.vue"
import Causes from "../parts/trouble/Causes.vue"
import Cure from "../parts/trouble/Cure.vue"
import Question from "../parts/trouble/Question.vue"
import Signs from "../parts/trouble/Signs.vue"
import { knownOf, triedOf } from "../store/diagnose.ts"
import { say } from "../store/done.ts"
import { placeOf } from "../store/home.ts"
import { house } from "../store/house.ts"
import { change, sure } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { casesOf, dayOf, elseQuery } from "../store/trouble.ts"
import { justChanged } from "../taps.ts"
import { t } from "../words/index.ts"

type Query = Record<string, string>
const { id } = defineProps<{ id: string }>(), router = useRouter(), route = useRoute(), parent = `${route.meta.tab === "today" ? "/today" : "/plant"}/${id}`
const plant = computed(() => { const p = house.plant.get(id); return p?.removed || p?.ended ? undefined : p })
watchEffect(() => { if (sure.value && !plant.value) void router.replace(parent) })
const about = computed(() => { const place = plant.value && placeOf(plant.value)?.name; return place ? t.pair(plant.value!.name, place) : plant.value?.name ?? "" })

const text = (key: string) => { const is = route.query[key]; return typeof is === "string" ? is : "" }, words = (key: string) => text(key).split(".").filter((x) => x)
const seen = computed(() => words("see").filter(isSign)), told = computed(() => words("said").filter(isSaid)), not = computed(() => words("not").filter(isCause))
/** Said to be over, or not to be it: until the next page is there this one stays as it was. */
const leaving = shallowRef<Case>()
const treated = computed(() => leaving.value ?? casesOf(id).find((c) => c.cause === (text("cure") || text("better"))))
const known = computed(() => (plant.value && seen.value.length ? knownOf(plant.value, seen.value, not.value) : undefined))
// after something was ruled out nothing is asked again: what was answered still holds
const question = computed(() => (known.value && !not.value.length ? nextQuestion(seen.value, told.value, known.value) : undefined))
const found = computed(() => (known.value ? causes(seen.value, told.value, known.value) : undefined))
/** One of them that has a page of its own: nothing wrong at all, or to be reported. */
const single = computed(() => { const all = found.value?.first ? [found.value.first, ...found.value.others] : [], is = text("is") ? all.find((g) => g.cause === text("is")) : all[0]; return is && (CURES[is.cause].fine || CURES[is.cause].report) ? is : undefined })
const failed = computed(() => { const last = not.value.at(-1); return last && plant.value && triedOf(plant.value, seen.value).includes(last) ? last : undefined })

/** What is on the screen. Ticking a sign is no other page. */
const step = computed(() => ["cure", "better", "see", "said", "not", "is"].map(text).join(" ")), early = justChanged(() => step.value)
// whoever hears the page starts again from its top
watch(step, () => { void nextTick(() => { document.querySelector("main")?.focus({ preventScroll: true }) }) })
const here = computed((): Query => ({ see: seen.value.join("."), ...(told.value.length && { said: told.value.join(".") }), ...(not.value.length && { not: not.value.join(".") }) }))
function go(query: Query): void { if (!early.value) void router.push({ query }) }
const signsAgain = () => { go({ on: seen.value.join(".") }) }
const answer = (word: Said) => { go({ ...here.value, said: [...told.value, word].join(".") }) }
const without = (...all: Cause[]) => { go({ ...here.value, not: [...not.value, ...all].join(".") }) }

/** Which page of this visit was the first: once there is a cure, going back does not lead through the questions again. */
const at = () => (history.state as { position?: number } | null)?.position ?? 0, opened = at(), came = !!(history.state as { back?: string } | null)?.back
async function settle(query: Query): Promise<void> {
  const asked = at() - opened
  if (asked > 0) await new Promise<void>((done) => { const off = router.afterEach(() => { off(); done() }); router.go(-asked) })
  await router.replace({ query })
}
const out = () => { if (came) router.go(opened - at() - 1); else void router.replace(parent) }
function leave(): void { if (!early.value) out() }
function start(cause: Cause): void {
  if (early.value) return
  if (CURES[cause].fine || (CURES[cause].report && single.value?.cause !== cause)) { go({ ...here.value, is: cause }); return }
  buzz(12)
  // one that is being treated already goes on from where it was
  if (!casesOf(id).some((c) => c.cause === cause)) void change(say(id, "trouble", noteOf(seen.value, told.value, cause))[0])
  void settle({ cure: cause })
}

function over(): void {
  if (early.value) return
  buzz(24)
  leaving.value = treated.value
  void change(say(id, "better", leaving.value!.cause)[0]); out()
}
/** It did not help: on to the next cause of the same signs. */
function same(worse = false): void {
  if (early.value) return
  buzz(12)
  const is = leaving.value = treated.value!
  void change(say(id, "same", is.cause)[0]); void settle({ ...elseQuery(is), ...(worse && { worse: "1" }) }).then(() => { leaving.value = undefined })
}
/** On the day it began nothing was tried yet: it is taken back. */
function wrong(): void {
  const is = treated.value!
  if (dayOf(is.at) !== today.value) { same(); return }
  if (early.value) return
  buzz(6)
  leaving.value = is
  void change({ table: "answer", id: is.id, set: { undone: 1 } }); void settle(elseQuery(is)).then(() => { leaving.value = undefined })
}
</script>

<template>
  <template v-if="plant">
    <Cure v-if="text('cure') && treated" :plant="plant" :about="about" :parent="parent" :is="treated" :better="`${parent}/help?better=${treated.cause}`" :early="early" @not="wrong" @over="over" />
    <Better v-else-if="text('better') && treated" :plant="plant" :parent="parent" :is="treated" :early="early" @over="over" @same="same" />
    <Signs v-else-if="!seen.length || !found" :plant="plant" :about="about" :parent="parent" @go="(all: Sign[]) => router.push({ query: { see: all.join('.') } })" />
    <Question v-else-if="question" :key="question.ask" :plant="plant" :about="about" :parent="parent" :is="question" :seen="seen" :orchid="known!.tags.has('orchid')" @say="answer" />
    <Alone v-else-if="single || !found.first" :plant="plant" :about="about" :parent="parent" :is="found" :guess="single" :early="early" @start="start(single!.cause)" @not="without(single!.cause)" @leave="leave" @change="signsAgain" />
    <Causes v-else :plant="plant" :about="about" :parent="parent" :is="found" :first="found.first" :signs="known!.signs" :failed="failed" :worse="!!text('worse')" :again="not.length > 0" :early="early" @start="start" @none="without(found!.first!.cause, ...found!.others.map((g) => g.cause))" @change="signsAgain" />
  </template>
</template>
