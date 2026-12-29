<script setup lang="ts">
// Which plant it is, below the name the family gave it: the two have nothing to do with each other. A tap corrects it, also by looking at its photo again.
import { ref, watchEffect } from "vue"
import type { Plant } from "../../shared/types.ts"
import { become, familyOf, findFamily, type Match, rename, scientific } from "../store/catalogue.ts"
import { plants } from "../store/home.ts"
import { changed } from "../store/merge.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"
import Icon from "./Icon.vue"
import Link from "./Link.vue"
import What from "./What.vue"

const { plant } = defineProps<{ plant: Plant }>(), asked = ref(false)
watchEffect(() => { if (plant.species) void findFamily(plant.species) })
async function tell(now: Partial<Plant>): Promise<void> {
  const set = changed(plant, now)
  if (Object.keys(set).length) await change({ table: "plant", id: plant.id, set })
}
async function is(m: Match): Promise<void> {
  asked.value = false
  await tell({ ...become(m), name: await rename(m, plant, plants.value.map((p) => p.name)) })
}
function onlyType(type: Plant["type"]): void { asked.value = false; void tell({ species: null, wild: null, type }) }
</script>

<template>
  <div class="which"><Link class="is" :class="{ known: plant.species }" @click="asked = true">{{ plant.species ? scientific(plant.species, familyOf(plant.species)) : t.whatAsk }}<Icon name="go" class="end" /></Link></div>
  <What v-if="asked" :type="plant.species ? undefined : plant.type" :photo="plant.photo" @close="asked = false" @match="is" @type="onlyType" />
</template>

<style scoped>
/* a line of the title, like the place below it: as high as its words, while the space a finger needs lies over the lines around */
.which { display: flex; margin-block: calc(-1 * var(--space-12)); }
.is { display: flex; align-items: center; min-width: 0; padding-block: var(--space-12); margin-block: calc(-1 * var(--space-12)); overflow-wrap: anywhere; }
.known { font: var(--small); color: var(--ink2); }
</style>
