<script setup lang="ts">
// Whether the pot is large enough: how to look, how to move it, and which of the two it was.
import { ref } from "vue"
import { monthsAt } from "../../shared/care.ts"
import { mixOf } from "../../shared/jobs.ts"
import { largerPot, SPRING } from "../../shared/repot.ts"
import type { Plant } from "../../shared/types.ts"
import type { Done } from "../store/done.ts"
import { home, when } from "../store/home.ts"
import { repotted, stillFits } from "../store/repot.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Choice from "./Choice.vue"
import Fact from "./Fact.vue"
import Sheet from "./Sheet.vue"
import Term from "./Term.vue"

const { plant, same } = defineProps<{ plant: Plant; /** Nothing says that it is small. */ same?: boolean }>()
defineEmits<{ close: []; done: [what: Done] }>()
const pot = ref<Plant["pot"]>(same ? plant.pot : largerPot(plant.pot)), sizes = (["small", "medium", "large"] as const).map((p) => [p, t.pots[p]] as const)
const soil = mixOf(plant).map((m) => t.mixes[m]).reduce(t.pair), months = when.months(monthsAt(SPRING, home.value?.lat ?? null))
</script>

<template>
  <Sheet :title="t.repot.ask" @close="$emit('close')">
    <p>{{ t.repot.check }}</p>
    <p>{{ t.repot.how }}</p>
    <div class="facts"><Fact :label="t.soil" :value="soil" /><Fact :label="t.feeding.months" :value="months" /></div>
    <Term :title="t.repot.size" />
    <Choice v-model="pot" :label="t.repot.size" :options="sizes" />
    <Button @click="$emit('done', repotted(plant, pot))">{{ t.repotted }}</Button>
    <Button second @click="$emit('done', stillFits(plant))">{{ t.repot.fits }}</Button>
  </Sheet>
</template>
