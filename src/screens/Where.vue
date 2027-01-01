<script setup lang="ts">
import { computed, ref } from "vue"
import { useRouter } from "vue-router"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Choice from "../parts/Choice.vue"
import Group from "../parts/Group.vue"
import { added, adding, finish } from "../store/adding.ts"
import { places, plants, when } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"
import { first } from "../when.ts"

const router = useRouter(), DAY = 86_400_000, n = adding.plants.length
if (!n) void router.replace("/add")
if (!places.value.some((p) => p.id === adding.place)) adding.place = places.value.length === 1 ? places.value[0]!.id : ""

const water = ref<"0" | "1" | "">("")
const where = computed((): [string, string][] => (places.value.length ? [...places.value.map((p): [string, string] => [p.id, p.name]), ["", t.noPlace]] : []))
const pots = (["small", "medium", "large", "ground"] as const).map((k) => [k, t.pots[k]] as const)
const days = [["0", first(when.ago(Date.now()))], ["1", first(when.ago(Date.now() - DAY))], ["", t.notSure]] as const
const { busy, send: add } = useSend(async () => {
  // they are to finish until they are in the home, also if the app is closed right now
  await change(...finish(plants.value.map((p) => p.name), water.value ? Date.now() - Number(water.value) * DAY : undefined))
  added()
  await router.replace("/plants")
})
</script>

<template>
  <div v-if="n" class="page split">
    <div class="head">
      <Bar to="/add/names" />
      <h1>{{ t.whereTitle }}</h1>
      <p class="lead">{{ t.count.forAll(n) }}</p>
    </div>
    <div class="half">
      <Group :title="t.place"><Choice v-model="adding.place" :label="t.place" :options="where" :more="t.newPlace" @more="router.push('/add/place')" /></Group>
    </div>
    <div class="half">
      <Group :title="t.pot"><Choice v-model="adding.pot" :label="t.pot" :options="pots" /></Group>
      <Group :title="t.lastWater"><Choice v-model="water" :label="t.lastWater" :options="days" /></Group>
      <Button class="part" :busy="busy" @click="add">{{ t.count.add(n) }}</Button>
    </div>
  </div>
</template>
