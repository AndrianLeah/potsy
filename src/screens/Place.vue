<script setup lang="ts">
import { computed, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { FACES, type Place } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Choice from "../parts/Choice.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import PlantRow from "../parts/PlantRow.vue"
import Sheet from "../parts/Sheet.vue"
import Switch from "../parts/Switch.vue"
import { describe, plantsIn, when } from "../store/home.ts"
import { house, seen } from "../store/house.ts"
import { change } from "../store/sync.ts"
import { leaningOf } from "../store/today.ts"
import { t } from "../words/index.ts"

const id = String(useRoute().params.id), router = useRouter()
const place = computed(() => { const p = house.place.get(id); return p?.removed ? undefined : p })
// someone else may take it away while it is open
watchEffect(() => { if (seen.rev && !place.value) void router.replace("/home") })

/** A tenth faster or slower is not worth a sentence. */
const learnt = computed(() => { const l = leaningOf(id); return l < -0.1 ? t.hereSooner : l > 0.1 ? t.hereLater : "" })

const asked = ref<"faces" | "sun">()
const none = ["", t.notSure] as const
const faces = [...FACES.map((f) => [f, t.faces[f]] as const), none], suns = [...["0", "2", "4", "6", "8"].map((n) => [n, when.hours(Number(n))] as const), none]
function save(set: Partial<Place>): void { asked.value = undefined; void change({ table: "place", id, set }) }
</script>

<template>
  <div v-if="place" class="page">
    <div class="half">
      <Bar to="/home" :action="t.edit" @action="router.push(`/place/${id}/edit`)" />
      <h1>{{ place.name }}</h1>
      <p class="lead">{{ describe(place) }}</p>
      <div class="facts">
        <Fact go :label="t.facing" :value="place.faces ? t.faces[place.faces] : t.notSure" :open="!place.faces" @click="asked = 'faces'" />
        <Fact go :label="t.sun" :value="place.sun === null ? t.notSure : when.hours(place.sun)" :open="place.sun === null" @click="asked = 'sun'" />
        <Switch v-if="place.kind !== 'room'" :label="t.rain" :on="place.rain === 1" @click="save({ rain: place.rain ? 0 : 1 })" />
      </div>
    </div>
    <div class="half">
      <Group v-if="learnt" :title="t.learntHere"><p>{{ learnt }}</p></Group>
      <Group v-if="plantsIn.get(id)" :title="t.tabs.plants">
        <PlantRow v-for="p in plantsIn.get(id)" :key="p.id" :plant="p" />
      </Group>
      <Sheet v-if="asked === 'faces'" :title="t.facing" @close="asked = undefined">
        <Choice :label="t.facing" :options="faces" :model-value="place.faces ?? ''" @update:model-value="save({ faces: $event || null })" />
      </Sheet>
      <Sheet v-if="asked === 'sun'" :title="t.sun" @close="asked = undefined">
        <Choice :label="t.sun" :options="suns" :model-value="place.sun === null ? '' : String(place.sun)" @update:model-value="save({ sun: $event ? Number($event) : null })" />
      </Sheet>
    </div>
  </div>
</template>
