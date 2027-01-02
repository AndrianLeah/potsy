<script setup lang="ts">
import { computed, ref, watchEffect } from "vue"
import { useRouter } from "vue-router"
import { outside } from "../../shared/base.ts"
import { summerOf, sunAt, winterOf } from "../../shared/sun.ts"
import { FACES, type Place, type Plant, RAINS, SOILS } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Choice from "../parts/Choice.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import PlantRow from "../parts/PlantRow.vue"
import Sheet from "../parts/Sheet.vue"
import Row from "../parts/Row.vue"
import Todo from "../parts/Todo.vue"
import { again, isCrop, overText, pastIn, resting, sowings, stageText, tasks } from "../store/garden.ts"
import { misplaced } from "../store/light.ts"
import { describe, home, placeOf, plantsIn, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { change, sure } from "../store/sync.ts"
import { leaningOf } from "../store/today.ts"
import { first, listed } from "../when.ts"
import { lang, t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter()
const place = computed(() => { const p = house.place.get(id); return p?.removed ? undefined : p })
// someone else may take it away while it is open
watchEffect(() => { if (sure.value && !place.value) void router.replace("/home") })

/** A tenth faster or slower is not worth a sentence. */
const learnt = computed(() => { const l = leaningOf(id); return l < -0.1 ? t.hereSooner : l > 0.1 ? t.hereLater : "" })

/** Those that would get better light somewhere else in the home. */
const wrong = computed(() => misplaced.value.filter((u) => u.plant.place === id))

/** What only a place outside has. */
const open = computed(() => place.value !== undefined && outside(place.value)), all = computed(() => plantsIn.value.get(id) ?? [])
const grown = computed(() => (open.value ? all.value.filter(isCrop) : [])), others = computed(() => all.value.filter((p) => !grown.value.includes(p)))
const todo = computed(() => tasks.value.filter((k) => placeOf(k.plant)?.id === id)), sowable = computed(() => (open.value ? again(id).slice(0, 2) : []))
/** Those with something to do are already above. */
const crops = computed(() => grown.value.filter((p) => !todo.value.some((k) => k.plant.id === p.id)))
/** "12 plants, to be picked in 2 weeks". */
const about = (p: Plant) => { const parts = [p.amount, stageText(p)].filter((x) => x); return parts.length ? first(parts.length > 1 ? t.pair(parts[0]!, parts[1]!) : parts[0]!) : undefined }
const canSow = computed(() => (sowings.value.now.length ? listed(lang, sowings.value.now.map((s) => s.name), t.count.more) : t.nothingToSow))
const before = computed(() => pastIn(id)), rests = computed(() => (place.value ? resting(place.value).map((p) => p.name) : [])), whole = ref(false)

/** The hours of sun in the middle of the summer and of the winter: written by someone, or worked out. Of a room nobody counts them. */
const suns = computed(() => {
  const p = place.value, lat = home.value?.lat ?? null
  if (!p || p.kind === "room") return []
  return ([["sun", t.summerSun, summerOf(lat)], ["winter", t.winterSun, winterOf(lat)]] as const).flatMap(([key, label, day]) => {
    const own = p[key] ?? null, is = sunAt(p, lat, day)
    return is === undefined && key === "winter" ? [] : [{ key, label, own, value: own !== null ? when.hours(own) : is === undefined ? t.notSure : t.sunAbout(when.hours(Math.round(is))), open: is === undefined }]
  })
})
const asked = ref<"faces" | "sun" | "winter" | "soil" | "rain">(), sunny = computed(() => suns.value.find((s) => s.key === asked.value))
const rains = RAINS.map((n) => [String(n), t.rains[n]!] as const)
const none = ["", t.notSure] as const
const faces = [...FACES.map((f) => [f, t.faces[f]] as const), none], soils = [...SOILS.map((s) => [s, t.soils[s]] as const), none], hours = computed(() => [...["0", "2", "4", "6", "8"].map((n) => [n, when.hours(Number(n))] as const), ["", place.value?.faces ? t.sunWorked : t.notSure] as const])
function save(set: Partial<Place>): void { asked.value = undefined; void change({ table: "place", id, set }) }
</script>

<template>
  <div v-if="place" class="page full">
    <div class="half">
      <Bar to="/home" :action="t.edit" @action="router.push(`/place/${id}/edit`)" />
      <div class="through line">
        <div class="through name">
          <h1>{{ place.name }}</h1>
          <p class="lead">{{ describe(place) }}</p>
        </div>
        <div class="facts">
          <Fact go :label="t.facing" :value="place.faces ? t.faces[place.faces] : t.notSure" :open="!place.faces" @click="asked = 'faces'" />
          <Fact v-for="s in suns" :key="s.key" go :label="s.label" :value="s.value" :open="s.open" @click="asked = s.key" />
          <Fact v-if="place.kind !== 'room'" go :label="t.rain" :value="t.rains[place.rain] ?? ''" @click="asked = 'rain'" />
          <Fact v-if="place.kind === 'garden'" go :label="t.soil" :value="place.soil ? t.soils[place.soil] : t.notSure" :open="!place.soil" @click="asked = 'soil'" />
        </div>
        <Group v-if="learnt" :title="t.learntHere"><p>{{ learnt }}</p></Group>
      </div>
    </div>
    <div class="half">
      <Row v-if="wrong.length" icon="today" :title="t.spots.group" :detail="listed(lang, wrong.map((u) => u.plant.name), t.count.more)" to="/month" />
      <Todo class="rows" :tasks="todo" :title="t.toDo" :more="sowable.length > 0">
        <Row v-for="s in sowable" :key="s.species" icon="sow" :title="s.name" :detail="t.sowAgain" :to="`/place/${id}/sow?crop=${encodeURIComponent(s.species)}`" />
      </Todo>
      <Group v-if="open" class="cards" :title="t.crops">
        <PlantRow v-for="p in crops" :key="p.id" :plant="p" :detail="about(p)" />
        <Row class="plain" icon="sow" :title="t.whatToSow" :detail="canSow" :to="`/place/${id}/sow`" />
      </Group>
      <Group v-if="others.length" class="cards" :title="t.tabs.plants">
        <PlantRow v-for="p in others" :key="p.id" :plant="p" />
      </Group>
      <Group v-if="before.length" class="cards" :title="t.pastHere" :action="!whole && before.length > 3 ? t.showMore : undefined" @action="whole = true">
        <p v-if="rests.length">{{ t.avoid(listed(lang, rests, t.count.more)) }}</p>
        <PlantRow v-for="p in before.slice(0, whole ? undefined : 3)" :key="p.id" :plant="p" :detail="overText(p)" />
      </Group>
      <Sheet v-if="asked === 'faces'" :title="t.facing" @close="asked = undefined">
        <Choice :label="t.facing" :options="faces" :model-value="place.faces ?? ''" @update:model-value="save({ faces: $event || null })" />
      </Sheet>
      <Sheet v-if="asked === 'soil'" :title="t.soil" @close="asked = undefined">
        <Choice :label="t.soil" :options="soils" :model-value="place.soil ?? ''" @update:model-value="save({ soil: $event || null })" />
      </Sheet>
      <Sheet v-if="sunny" :title="sunny.label" @close="asked = undefined">
        <p v-if="place.faces">{{ t.sunHow }}</p>
        <Choice :label="sunny.label" :options="hours" :model-value="sunny.own === null ? '' : String(sunny.own)" @update:model-value="save({ [sunny.key]: $event ? Number($event) : null })" />
      </Sheet>
      <Sheet v-if="asked === 'rain'" :title="t.rain" @close="asked = undefined">
        <Choice :label="t.rain" :options="rains" :model-value="String(place.rain)" @update:model-value="save({ rain: Number($event) as Place['rain'] })" />
      </Sheet>
    </div>
  </div>
</template>

<style scoped>
/* the name, what is known of it and what was learnt there: on one line */
@media (min-width: 720px) and (min-height: 500px) {
  .line { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-12) var(--space-24); align-items: start; }
  .name { display: block; }
  .name > .lead { margin-top: 0; }
  .line > .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .line > section { grid-column: 1 / -1; margin-top: 0; }
}
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  .line { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .line > section { grid-column: auto; }
  /* nothing was learnt yet: there is room for all its facts */
  .line > .facts:last-child { grid-column: span 2; grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
</style>
