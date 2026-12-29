<script setup lang="ts">
// A new place, or the name and kind of one that is there.
import { computed, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import { FACES, KINDS, type Place, RAINS } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Choice from "../parts/Choice.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Remove from "../parts/Remove.vue"
import { goBack } from "../back.ts"
import { adding } from "../store/adding.ts"
import { freeName, places, plantsIn, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { changed } from "../store/merge.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"

const route = useRoute(), router = useRouter(), id = route.params.id as string | undefined, old = id ? house.place.get(id) : undefined
/** Asked while plants are being added: it is where they go. */
const forNew = route.path === "/add/place"
if (id && !old) void router.replace("/home")
const parent = id ? `/place/${id}` : forNew ? "/add/where" : "/home"

const kind = ref<Place["kind"]>(old?.kind ?? "room"), name = ref(old?.name ?? ""), faces = ref<NonNullable<Place["faces"]> | "">(""), sun = ref(""), rain = ref("0"), removing = ref(false)
const kinds = KINDS.map((k) => [k, t.kinds[k]] as const)
const directions = FACES.map((f) => [f as typeof faces.value, t.faces[f]] as const), rains = RAINS.map((n) => [String(n), t.rains[n]!] as const), hours = ["0", "2", "4", "6", "8"].map((n) => [n, when.hours(Number(n))] as const)
const left = computed(() => plantsIn.value.get(id ?? "")?.length ?? 0)

async function save(): Promise<void> {
  const others = places.value.filter((p) => p.id !== id).map((p) => p.name)
  const set: Partial<Place> = { name: name.value.trim() || freeName(t.kinds[kind.value], others), kind: kind.value }
  if (id) { const what = changed(old!, set); if (Object.keys(what).length) await change({ table: "place", id, set: what }) }
  else {
    const made = crypto.randomUUID()
    if (forNew) adding.place = made
    await change({ table: "place", id: made, add: true, set: { ...set, faces: faces.value || null, sun: kind.value === "garden" && sun.value ? Number(sun.value) : null, rain: kind.value === "room" ? 0 : (Number(rain.value) as Place["rain"]), position: Math.max(0, ...places.value.map((p) => p.position)) + 1 } })
  }
  goBack(router, parent)
}
async function remove(): Promise<void> {
  await change({ table: "place", id: id!, set: { removed: 1 } })
  await router.replace("/home")
}
</script>

<template>
  <form class="page" @submit.prevent="save">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ old ? old.name : t.newPlace }}</h1>
      <Choice v-model="kind" class="part" :label="t.kindAsk" :options="kinds" />
      <Field v-model="name" :label="t.placeName" above icon="plants" :placeholder="t.kinds[kind]" autocomplete="off" maxlength="40" />
    </div>
    <div class="half">
      <template v-if="!old">
        <Group :title="t.facing"><Choice v-model="faces" :label="t.facing" :options="directions" /></Group>
        <!-- a garden may have no side at all; of a balcony the hours are worked out from it -->
        <Group v-if="kind === 'garden'" :title="t.summerSun"><Choice v-model="sun" :label="t.summerSun" :options="hours" /></Group>
        <Group v-if="kind !== 'room'" :title="t.rain"><Choice v-model="rain" :label="t.rain" :options="rains" /></Group>
      </template>
      <Button class="part">{{ old ? t.save : t.tabs.add }}</Button>
      <Link v-if="old && session.me?.role === 'adult'" type="button" class="bad" @click="removing = true">{{ t.removePlace }}</Link>
      <Remove v-if="removing" :name="old!.name" :detail="left ? t.count.stay(left) : ''" @yes="remove" @no="removing = false" />
    </div>
  </form>
</template>

<style scoped>
</style>
