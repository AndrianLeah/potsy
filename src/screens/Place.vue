<script setup lang="ts">
import { computed, ref, watchEffect } from "vue"
import { useRouter } from "vue-router"
import { outside } from "../../shared/base.ts"
import { FACES, type Place, type Plant, SOILS } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Choice from "../parts/Choice.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import PlantRow from "../parts/PlantRow.vue"
import Sheet from "../parts/Sheet.vue"
import Switch from "../parts/Switch.vue"
import Row from "../parts/Row.vue"
import Todo from "../parts/Todo.vue"
import { again, isCrop, overText, pastIn, resting, sowings, stageText, tasks } from "../store/garden.ts"
import { misplaced } from "../store/light.ts"
import { describe, placeOf, plantsIn, when } from "../store/home.ts"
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

const asked = ref<"faces" | "sun" | "soil">()
const none = ["", t.notSure] as const
const faces = [...FACES.map((f) => [f, t.faces[f]] as const), none], soils = [...SOILS.map((s) => [s, t.soils[s]] as const), none], suns = [...["0", "2", "4", "6", "8"].map((n) => [n, when.hours(Number(n))] as const), none]
function save(set: Partial<Place>): void { asked.value = undefined; void change({ table: "place", id, set }) }
</script>

<template>
  <div v-if="place" class="page full">
    <div class="half">
      <Bar to="/home" :action="t.edit" @action="router.push(`/place/${id}/edit`)" />
      <h1>{{ place.name }}</h1>
      <p class="lead">{{ describe(place) }}</p>
      <div class="facts">
        <Fact go :label="t.facing" :value="place.faces ? t.faces[place.faces] : t.notSure" :open="!place.faces" @click="asked = 'faces'" />
        <Fact go :label="t.sun" :value="place.sun === null ? t.notSure : when.hours(place.sun)" :open="place.sun === null" @click="asked = 'sun'" />
        <Switch v-if="place.kind !== 'room'" :label="t.rain" :on="place.rain === 1" @click="save({ rain: place.rain ? 0 : 1 })" />
        <Fact v-if="place.kind === 'garden'" go :label="t.soil" :value="place.soil ? t.soils[place.soil] : t.notSure" :open="!place.soil" @click="asked = 'soil'" />
      </div>
    </div>
    <div class="half">
      <Group v-if="learnt" :title="t.learntHere"><p>{{ learnt }}</p></Group>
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
      <Sheet v-if="asked === 'sun'" :title="t.sun" @close="asked = undefined">
        <Choice :label="t.sun" :options="suns" :model-value="place.sun === null ? '' : String(place.sun)" @update:model-value="save({ sun: $event ? Number($event) : null })" />
      </Sheet>
    </div>
  </div>
</template>
