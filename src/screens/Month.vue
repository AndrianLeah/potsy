<script setup lang="ts">
// What there is to do this month, for all the plants together.
import { computed, ref } from "vue"
import type { Plant } from "../../shared/types.ts"
import { few } from "../few.ts"
import Bar from "../parts/Bar.vue"
import Camera from "../parts/Camera.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Repot from "../parts/Repot.vue"
import Round from "../parts/Round.vue"
import Row from "../parts/Row.vue"
import { type Done, useDone } from "../store/done.ts"
import { shot } from "../store/growth.ts"
import { when } from "../store/home.ts"
import { called, misplaced } from "../store/light.ts"
import { cleaned, due, monthName, names, pruned, unseen } from "../store/month.ts"
import { toLook } from "../store/round.ts"
import { useSend } from "../store/send.ts"
import { inShort } from "../store/shopping.ts"
import { bare } from "../when.ts"
import { t } from "../words/index.ts"

const { done, early, tell, undo } = useDone<Done & { plant?: Plant }>(), asked = ref<Plant>()
const repot = few(() => due.repot.value), prune = few(() => due.prune.value), photos = few(() => unseen.value), lights = few(() => misplaced.value), grow = few(() => due.grow.value)
const pots = computed(() => done.value.filter((d) => d.icon === "pot")), cuts = computed(() => done.value.filter((d) => d.icon === "cut")), leaves = computed(() => done.value.filter((d) => d.icon === "leaf")), shots = computed(() => done.value.filter((d) => d.icon === "pictures"))
const empty = computed(() => !done.value.length && !due.repot.value.length && !due.prune.value.length && !due.clean.value.length && !unseen.value.length && !toLook.value)
function repotted(is: Done): void { const plant = asked.value!; asked.value = undefined; tell({ ...is, plant }) }
/** Whose photo is being taken. */
const camera = ref<InstanceType<typeof Camera>>()
let of: Plant | undefined, files: File[] = []
function take(plant: Plant): void { if (early.value || busy.value) return; of = plant; camera.value!.open() }
const { wrong, busy, send: keep } = useSend(async () => { const plant = of!, is = await shot(plant, files[0]!); tell({ ...is, plant }, true) })
</script>

<template>
  <div class="page full">
    <div class="head">
      <Bar to="/home" />
      <h1>{{ t.month.title }}</h1>
      <p class="lead">{{ empty ? t.month.nothing : monthName }}</p>
    </div>
    <div class="half">
      <div class="rows part">
        <Round />
        <Row v-for="d in leaves" :key="d.key" :icon="d.icon" :title="d.text" :detail="t.done"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.text)" @click="undo(d)">{{ t.undo }}</Link></Row>
        <Row v-if="due.clean.value.length" icon="leaf" :title="t.clean.title" :detail="bare(t.feedFor(names(due.clean.value), t.clean.short))"><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, t.clean.title)" @click="tell(cleaned(due.clean.value.map((j) => j.plant)))">{{ t.done }}</Link></Row>
        <Row icon="basket" :title="t.shopping.title" :detail="inShort" to="/shopping" />
      </div>
    </div>
    <div class="half">
      <div class="through groups">
        <Group v-if="due.repot.value.length || pots.length" class="cards" :style="{ '--n': pots.length + repot.rows.length }" :title="t.month.repot" :action="repot.more" @action="repot.open">
          <Row v-for="d in pots" :key="d.key" :title="d.plant!.name" :detail="d.text"><template #picture><Photo :id="d.plant!.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant!.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
          <Row v-for="j in repot.rows" :key="j.plant.id" :title="j.plant.name" :detail="t.repot.look" :to="`/plant/${j.plant.id}`"><template #picture><Photo :id="j.plant.photo" :of="j.plant.id" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.repotted, j.plant.name)" @click="early || (asked = j.plant)">{{ t.repotted }}</Link></Row>
        </Group>
        <Group v-if="due.prune.value.length || cuts.length" class="cards" :style="{ '--n': cuts.length + prune.rows.length }" :title="t.month.prune" :action="prune.more" @action="prune.open">
          <Row v-for="d in cuts" :key="d.key" :title="d.plant!.name" :detail="t.done"><template #picture><Photo :id="d.plant!.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant!.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
          <Row v-for="j in prune.rows" :key="`${j.plant.id} ${j.cut}`" :title="j.plant.name" :detail="bare(t.cuts[j.cut!])" :to="`/plant/${j.plant.id}/year`"><template #picture><Photo :id="j.plant.photo" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.done, j.plant.name)" @click="tell({ ...pruned(j.plant), plant: j.plant })">{{ t.done }}</Link></Row>
        </Group>
        <Group v-if="unseen.length || shots.length" class="cards" :style="{ '--n': shots.length + photos.rows.length }" :title="t.month.photos" :action="photos.more" @action="photos.open">
          <p v-if="wrong" role="alert">{{ wrong }}</p>
          <Row v-for="d in shots" :key="d.key" :title="d.plant!.name" :detail="d.text"><template #picture><Photo :id="d.is[0]!.id" /></template><Link :aria-disabled="early || undefined" :aria-label="t.pair(t.undo, d.plant!.name)" @click="undo(d)">{{ t.undo }}</Link></Row>
          <Row v-for="p in photos.rows" :key="p.id" :title="p.name"><template #picture><Photo :id="p.photo" /></template><Link :aria-disabled="early || busy || undefined" :aria-label="t.pair(t.month.take, p.name)" @click="take(p)">{{ t.month.take }}</Link></Row>
          <Camera ref="camera" from="camera" @photos="files = $event; keep()" />
        </Group>
        <Group v-if="misplaced.length" class="cards" :style="{ '--n': lights.rows.length }" :title="t.spots.group" :action="lights.more" @action="lights.open">
          <Row v-for="u in lights.rows" :key="u.plant.id" :title="u.plant.name" :detail="t.spots.better(called(u.better!))" :to="`/plant/${u.plant.id}`"><template #picture><Photo :id="u.plant.photo" /></template></Row>
        </Group>
        <Group v-if="due.grow.value.length" class="cards" :style="{ '--n': grow.rows.length }" :title="t.month.grow" :action="grow.more" @action="grow.open">
          <Row v-for="j in grow.rows" :key="j.plant.id" :title="j.plant.name" :detail="when.months(j.months!)" :to="`/plant/${j.plant.id}/year`"><template #picture><Photo :id="j.plant.photo" /></template></Row>
        </Group>
      </div>
    </div>
    <Repot v-if="asked" :plant="asked" @close="asked = undefined" @done="repotted" />
  </div>
</template>

<style scoped>
/* a phone on its side: what there is to do, then the plants of each job, down one column and then the other */
@media (min-width: 720px) and (height < 500px) {
  .page.full { display: block; columns: 2; column-gap: var(--space-24); }
  .head { display: flex; flex-direction: column; gap: var(--space-12); }
  .page > .half { display: contents; }
  .half > .rows { margin: var(--space-24) 0; }
  .rows > :deep(.row), section > :deep(.row) { break-inside: avoid; }
  section { margin: 0 0 var(--space-24); }
  section > :deep(header) { break-after: avoid; }
}
</style>
