<script setup lang="ts">
// Through the year with one plant: a larger pot, pruning, new plants from it, clean leaves; when each was done and when it comes again.
import { computed, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import type { Answer } from "../../shared/types.ts"
import { keepColumns } from "../columns.ts"
import Bar from "../parts/Bar.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Repot from "../parts/Repot.vue"
import Row from "../parts/Row.vue"
import Term from "../parts/Term.vue"
import { type Done, useDone } from "../store/done.ts"
import { answers, now, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { cleaned, cutHow, growHow, type Job, jobsFor, pruned } from "../store/month.ts"
import { soilOf } from "../store/repot.ts"
import { sure } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), parent = `${useRoute().meta.tab === "today" ? "/today" : "/plant"}/${id}`
const plant = computed(() => { const p = house.plant.get(id); return p?.removed || p?.ended ? undefined : p })
watchEffect(() => { if (sure.value && !plant.value) void router.replace(parent) })

const jobs = computed(() => (plant.value ? jobsFor(plant.value) : [])), of = (what: Job["what"]) => jobs.value.filter((j) => j.what === what)
const { done, early, tell, undo } = useDone(), asked = ref(false), noted = (icon: Done["icon"]) => done.value.find((d) => d.icon === icon)
const last = (...kinds: Answer["kind"][]) => { const a = answers.value.get(id)?.find((a) => kinds.includes(a.kind)); return a ? when.day(a.at, now.value) : t.feeding.never }
const next = (all: Job[]) => { const day = Math.min(...all.map((j) => j.day)); return day <= today.value ? t.nowOn : when.date(day, today.value) }
</script>

<template>
  <div v-if="plant" class="page sections" @pointerdown.capture="keepColumns" @keydown.capture="keepColumns">
    <div class="head">
      <Bar :to="parent" />
      <h1>{{ t.year.title }}</h1>
      <p class="lead">{{ plant.name }}</p>
    </div>
    <div class="half">
      <Group v-if="of('repot').length" :title="t.month.repot" :action="noted('pot') ? undefined : t.repotted" @action="asked = true">
        <Row v-if="noted('pot')" icon="pot" :title="noted('pot')!.text"><Link :aria-disabled="early || undefined" @click="undo(noted('pot')!)">{{ t.undo }}</Link></Row>
        <div class="facts"><Fact :label="t.feeding.last" :value="last('repotted', 'planted')" /><Fact :label="t.feeding.next" :value="next(of('repot'))" /><Fact :label="t.soil" :value="soilOf(plant)" /></div>
      </Group>
      <Group v-if="of('prune').length" :title="t.month.prune" :action="noted('cut') ? undefined : t.year.pruned" @action="tell(pruned(plant))">
        <Row v-if="noted('cut')" icon="cut" :title="t.done"><Link :aria-disabled="early || undefined" @click="undo(noted('cut')!)">{{ t.undo }}</Link></Row>
        <Term v-for="j in of('prune')" :key="j.cut! + j.months" :title="when.months(j.months!)" :text="cutHow(plant, j.cut!)" />
        <div class="facts"><Fact :label="t.feeding.last" :value="last('pruned')" /></div>
      </Group>
    </div>
    <div class="half">
      <Group v-if="of('grow').length" :title="t.month.grow">
        <Term v-for="j in of('grow')" :key="j.way" :title="when.months(j.months!)" :text="growHow(plant, j.way!)" />
      </Group>
      <Group v-if="of('clean').length" :title="t.clean.title" :action="noted('leaf') ? undefined : t.year.cleaned" @action="tell(cleaned([plant]))">
        <Row v-if="noted('leaf')" icon="leaf" :title="t.done"><Link :aria-disabled="early || undefined" @click="undo(noted('leaf')!)">{{ t.undo }}</Link></Row>
        <p>{{ t.clean.how }}</p>
        <div class="facts"><Fact :label="t.feeding.last" :value="last('cleaned')" /></div>
      </Group>
    </div>
    <Repot v-if="asked" :plant="plant" @close="asked = false" @done="asked = false; tell($event)" />
  </div>
</template>
