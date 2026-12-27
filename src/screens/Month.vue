<script setup lang="ts">
// What there is to do this month, for all the plants together.
import { computed, ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Repot from "../parts/Repot.vue"
import Round from "../parts/Round.vue"
import Row from "../parts/Row.vue"
import { type Done, useDone } from "../store/done.ts"
import { when } from "../store/home.ts"
import { misplaced } from "../store/light.ts"
import { cleaned, due, monthName, names, pruned } from "../store/month.ts"
import { toLook } from "../store/round.ts"
import { bare } from "../when.ts"
import { t } from "../words/index.ts"

const { done, early, tell, undo } = useDone<Done & { plant?: Plant }>(), asked = ref<Plant>(), whole = ref(false)
const pots = computed(() => done.value.filter((d) => d.icon === "pot")), cuts = computed(() => done.value.filter((d) => d.icon === "cut")), leaves = computed(() => done.value.filter((d) => d.icon === "leaf"))
const empty = computed(() => !done.value.length && !due.repot.value.length && !due.prune.value.length && !due.clean.value.length && !toLook.value)
function repotted(is: Done): void { const plant = asked.value!; asked.value = undefined; tell({ ...is, plant }) }
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar to="/home" />
      <h1>{{ t.month.title }}</h1>
      <p class="lead">{{ empty ? t.month.nothing : monthName }}</p>
      <Round />
      <Group v-if="due.repot.value.length || pots.length" :title="t.month.repot">
        <Row v-for="d in pots" :key="d.key" :title="d.plant!.name" :detail="d.text"><template #picture><Photo :id="d.plant!.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant!.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
        <Row v-for="j in due.repot.value" :key="j.plant.id" :title="j.plant.name" :detail="t.repot.look" :to="`/plant/${j.plant.id}`"><template #picture><Photo :id="j.plant.photo" :of="j.plant.id" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.repotted, j.plant.name)" @click="early || (asked = j.plant)">{{ t.repotted }}</Link></Row>
      </Group>
      <Group v-if="due.prune.value.length || cuts.length" :title="t.month.prune">
        <Row v-for="d in cuts" :key="d.key" :title="d.plant!.name" :detail="t.done"><template #picture><Photo :id="d.plant!.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant!.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
        <Row v-for="j in due.prune.value" :key="`${j.plant.id} ${j.cut}`" :title="j.plant.name" :detail="bare(t.cuts[j.cut!])" :to="`/plant/${j.plant.id}/year`"><template #picture><Photo :id="j.plant.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, j.plant.name)" @click="tell({ ...pruned(j.plant), plant: j.plant })">{{ t.done }}</Link></Row>
      </Group>
      <Group v-if="due.clean.value.length || leaves.length" :title="t.clean.title">
        <Row v-for="d in leaves" :key="d.key" :icon="d.icon" :title="t.done"><Link :aria-disabled="early || undefined" @click="undo(d)">{{ t.undo }}</Link></Row>
        <Row v-if="due.clean.value.length" icon="leaf" :title="names(due.clean.value)" :detail="bare(t.clean.how)"><Link :aria-disabled="early || undefined" @click="tell(cleaned(due.clean.value.map((j) => j.plant)))">{{ t.done }}</Link></Row>
      </Group>
    </div>
    <div class="half">
      <Group v-if="misplaced.length" :title="t.spots.group">
        <Row v-for="u in misplaced" :key="u.plant.id" :title="u.plant.name" :detail="t.spots.better(u.better!.name)" :to="`/plant/${u.plant.id}`"><template #picture><Photo :id="u.plant.photo" /></template></Row>
      </Group>
      <Group v-if="due.grow.value.length" :title="t.month.grow" :action="!whole && due.grow.value.length > 4 ? t.showMore : undefined" @action="whole = true">
        <Row v-for="j in due.grow.value.slice(0, whole || due.grow.value.length < 5 ? undefined : 3)" :key="j.plant.id" :title="j.plant.name" :detail="when.months(j.months!)" :to="`/plant/${j.plant.id}/year`"><template #picture><Photo :id="j.plant.photo" /></template></Row>
      </Group>
    </div>
    <Repot v-if="asked" :plant="asked" @close="asked = undefined" @done="repotted" />
  </div>
</template>
