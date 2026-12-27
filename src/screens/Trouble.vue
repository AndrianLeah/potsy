<script setup lang="ts">
// "Something wrong?": what one sees, one question about it, and the likeliest cause with what to do. Each step is an address, so that going back is one step.
import { computed, ref, watch, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { ASKED, type Symptom } from "../../shared/trouble.ts"
import { goBack } from "../back.ts"
import { buzz } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Option from "../parts/Option.vue"
import { placeOf } from "../store/home.ts"
import { house } from "../store/house.ts"
import { change, sure } from "../store/sync.ts"
import { guesses, openOf, signs, signText, tell, triedText } from "../store/trouble.ts"
import { justChanged } from "../taps.ts"
import { said } from "../when.ts"
import { t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), route = useRoute(), parent = `${route.meta.tab === "today" ? "/today" : "/plant"}/${id}`
const plant = computed(() => { const p = house.plant.get(id); return p?.removed || p?.ended ? undefined : p })
watchEffect(() => { if (sure.value && !plant.value) void router.replace(parent) })
const about = computed(() => { const place = plant.value && placeOf(plant.value)?.name; return place ? t.pair(plant.value!.name, place) : plant.value?.name })

const SYMPTOMS = Object.keys(ASKED) as Symptom[], known = (x: unknown): x is Symptom => SYMPTOMS.includes(x as Symptom)
/** What is being tried, unless something else is being looked for. */
const trying = computed(() => (route.query.see ? undefined : openOf(id)))
const symptom = computed(() => trying.value?.symptom ?? (known(route.query.see) ? route.query.see : undefined))
const details = computed(() => (symptom.value ? (Object.entries(t.details[symptom.value]) as [string, string][]) : []))
const detail = computed(() => trying.value?.detail ?? details.value.find(([k]) => k === route.query.how)?.[0])
/** Those that someone has just said it is not. */
const not = ref<string[]>([]), all = computed(() => (plant.value && symptom.value && detail.value ? guesses(plant.value, symptom.value, detail.value, not.value) : []))
watch(() => `${route.query.see} ${route.query.how}`, () => { not.value = [] })
const guess = computed(() => (trying.value ? { cause: trying.value.cause } : all.value[0])), early = justChanged(() => `${guess.value?.cause} ${trying.value?.id}`)
const why = computed(() => (trying.value ? triedText(trying.value) : said(not.value.length ? t.otherCause : t.likelyCause, ...[signText(guess.value!, signs(plant.value!))].filter((x) => x))))

const see = (what: string) => router.push({ query: { see: what } }), how = (what: string) => router.push({ query: { ...route.query, how: what } })
/** Which screen of this visit was the first: once there is an answer, going back does not lead through the questions again. */
const at = () => (history.state as { position?: number } | null)?.position ?? 0, first = at()
function start(): void {
  if (early.value) return
  buzz(12)
  void change(tell(id, "trouble", `${symptom.value}.${detail.value}.${guess.value!.cause}`))
  const settle = () => void router.replace({ query: {} }), asked = at() - first
  if (asked <= 0) { settle(); return }
  const off = router.afterEach(() => { off(); settle() })
  router.go(-asked)
}
function other(): void { if (!early.value) not.value.push(guess.value!.cause) }
function better(): void { if (early.value) return; buzz(24); void change(tell(id, "better")); goBack(router, parent) }
/** It did not help: on to the next cause of the same trouble. */
function same(): void {
  if (early.value) return
  buzz(12)
  const query = { see: symptom.value!, how: detail.value! }
  void change(tell(id, "same")); void router.replace({ query })
}
function undo(): void { if (early.value) return; buzz(6); const { id: said, symptom: see, detail: how } = trying.value!; void change({ table: "answer", id: said, set: { undone: 1 } }); void router.replace({ query: { see, how } }) }
</script>

<template>
  <div v-if="plant" class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ symptom ? t.symptoms[symptom] : t.wrong }}</h1>
      <p class="lead">{{ about }}</p>
      <Group v-if="!symptom" :title="t.whatSeen"><Option v-for="s in SYMPTOMS" :key="s" :title="t.symptoms[s]" @click="see(s)" /></Group>
      <Group v-else-if="!detail" :title="t.asks[symptom]"><Option v-for="[key, text] in details" :key="key" :title="text" @click="how(key)" /></Group>
      <template v-else-if="guess">
        <Group :title="t.causes[guess.cause][0]!" aria-live="polite">
          <p>{{ why }}</p>
          <p>{{ t.causes[guess.cause][1] }}</p>
          <p>{{ t.askAgain }}</p>
        </Group>
        <template v-if="trying">
          <Button :aria-disabled="early || undefined" @click="better">{{ t.better }}</Button>
          <Button second :aria-disabled="early || undefined" @click="same">{{ t.same }}</Button>
          <Link :aria-disabled="early || undefined" @click="undo">{{ t.undo }}</Link>
        </template>
        <template v-else>
          <Button :aria-disabled="early || undefined" @click="start">{{ t.tryIt }}</Button>
          <Button second :aria-disabled="early || undefined" @click="other">{{ t.notThat }}</Button>
        </template>
      </template>
      <p v-else>{{ t.noMoreCauses }}</p>
    </div>
    <div v-if="symptom && detail" class="half">
      <Group :title="t.seeElse"><Option v-for="s in SYMPTOMS.filter((s) => s !== symptom)" :key="s" :title="t.symptoms[s]" @click="see(s)" /></Group>
    </div>
  </div>
</template>
