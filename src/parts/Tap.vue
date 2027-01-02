<script setup lang="ts">
// How hard the tap water is, in the unit written on the bill, and which plants mind the lime in it.
import { computed, ref, watch } from "vue"
import { careOf, LIMY } from "../../shared/care.ts"
import { home, plants } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { exchange } from "../store/sync.ts"
import { said } from "../when.ts"
import { lang, t } from "../words/index.ts"
import Button from "./Button.vue"
import Choice from "./Choice.vue"
import Fact from "./Fact.vue"
import Field from "./Field.vue"
import Group from "./Group.vue"
import PlantRow from "./PlantRow.vue"

/** French degrees in one of each: it is kept in those. */
const IN = { f: 1, d: 1.783, mg: 0.1, eq: 5.005 }
type Unit = keyof typeof IN
/** From here on it leaves much lime. */
const HARD = 30
/** Where it is counted in milliequivalents, and how they are written there. */
const eq = { ru: "мг-экв/л", uk: "ммоль/дм³" }[lang as string]
const units: [Unit, string][] = [...(eq ? [["eq", eq] as [Unit, string]] : []), ["f", t.units.f], ["d", t.units.d], ["mg", "mg/L"]], KEPT = "unit"
/** What the water companies of each country write. */
const usual: Unit = eq ? "eq" : ["it", "fr", "es"].includes(lang) ? "f" : ["de", "nl", "pl"].includes(lang) ? "d" : "mg"
const old = localStorage.getItem(KEPT), unit = ref<Unit>(units.find(([u]) => u === old)?.[0] ?? usual)
const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 1, useGrouping: false })
const known = computed(() => home.value?.hardness ?? null), shown = computed(() => (known.value === null ? "" : number.format(known.value / IN[unit.value])))
const text = ref(shown.value)
watch(unit, (now) => { localStorage.setItem(KEPT, now) })
// the number that was there follows the unit, and the other phones; the one being typed is left alone
watch(shown, (now, before) => { if (text.value === before) text.value = now })

const { wrong, busy, send } = useSend(async () => {
  const typed = text.value.normalize("NFKC").trim().replace(",", ".")
  if (typed && !/^\d+(\.\d+)?$/.test(typed)) throw new Error("hardness")
  await api("PUT", "water", { hardness: typed ? Number(typed) * IN[unit.value] : null })
  await exchange()
  text.value = shown.value
})
const about = computed(() => (known.value === null ? "" : t.waterIs[known.value >= HARD ? "hard" : known.value > LIMY ? "medium" : "soft"]))
const minds = computed(() => (known.value !== null && known.value > LIMY ? plants.value.flatMap((plant) => { const { lime, fluor } = careOf(plant); return lime || fluor ? [{ plant, detail: fluor ? t.distilledBetter : t.rainBetter }] : [] }) : []))
</script>

<template>
  <Group v-if="session.me?.role === 'adult' || known !== null" :title="t.tapWater">
    <form v-if="session.me?.role === 'adult'" @submit.prevent="send">
      <Field v-model="text" :label="t.hardness" icon="drop" :wrong="wrong" inputmode="decimal" autocomplete="off" maxlength="6" />
      <Choice v-model="unit" :label="t.hardness" :options="units" />
      <Button v-if="text !== shown" :busy="busy">{{ t.save }}</Button>
    </form>
    <div v-else class="facts"><Fact :label="t.hardness" :value="`${shown} ${units.find(([u]) => u === unit)![1]}`" /></div>
    <p>{{ about ? said(about, t.waterWhere) : t.waterWhere }}</p>
    <div v-if="minds.length" class="minds"><PlantRow v-for="m in minds" :key="m.plant.id" :plant="m.plant" :detail="m.detail" /></div>
  </Group>
</template>

<style scoped>
form { display: grid; gap: var(--space-12); }
@media (min-width: 720px) and (min-height: 500px) { .minds { margin-top: var(--space-12); } }
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  section { display: grid; grid-template: auto auto 1fr / repeat(2, minmax(0, 1fr)); column-gap: var(--space-24); align-items: start; }
  section > :deep(header) { grid-column: 1 / -1; }
  section > :is(form, .facts, p) { grid-column: 1; }
  .minds { grid-area: 2 / 2 / span 2; margin: 0; }
}
</style>
