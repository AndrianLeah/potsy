<script setup lang="ts">
// Whose word each value on this plant's page is: opened by whoever wants to know, and fetched only then.
import { onMounted, ref } from "vue"
import { type Basis, basisOf, type What } from "../../shared/basis.ts"
import type { Plant } from "../../shared/types.ts"
import { sources } from "../store/catalogue.ts"
import { errorText, t } from "../words/index.ts"
import Sheet from "./Sheet.vue"

const { plant } = defineProps<{ plant: Plant }>()
defineEmits<{ close: [] }>()
const LABELS: Record<What, string> = { kind: t.watering.water, which: t.watering.which, feed: t.feed, light: t.light, shelter: t.cold, pets: t.pets }
/** As each of them calls itself. */
const NAMES: [string, string][] = [["rhs.org.uk", "RHS"], ["ncsu.edu", "NC State"], ["clemson.edu", "Clemson"], ["iastate.edu", "Iowa State"], ["ufl.edu", "University of Florida"], ["umd.edu", "University of Maryland"], ["usu.edu", "Utah State"], ["oregonstate.edu", "Oregon State"], ["ucdavis.edu", "UC Davis"], ["psu.edu", "Penn State"], ["pnwhandbooks.org", "PNW Handbooks"], ["petpoisonhelpline.com", "Pet Poison Helpline"], ["merckvetmanual.com", "Merck Veterinary Manual"], ["kew.org", "Kew"], ["10.3897/VCS.98324", "Ecological Indicator Values for Europe"]]
/** Each of them once: also what is kept in the archive is its own. */
const pages = (b: Basis): [string, string][] => [...new Map([...b.from].reverse().map((url): [string, string] => [NAMES.find(([part]) => url.includes(part))?.[1] ?? new URL(url).hostname.replace(/^www\./, ""), url]))].reverse()
const all = ref<Basis[]>([]), wrong = ref("")
onMounted(async () => { try { all.value = basisOf(plant, await sources()) } catch (e) { wrong.value = errorText(e) } })
</script>

<template>
  <Sheet :title="t.sources" @close="$emit('close')">
    <p v-if="wrong" role="alert">{{ wrong }}</p>
    <div v-for="b in all" :key="b.what" class="basis">
      <h3>{{ LABELS[b.what] }}</h3>
      <p v-if="b.from.length"><a v-for="[name, url] in pages(b)" :key="url" :href="url" target="_blank" rel="noopener">{{ name }}</a></p>
      <p v-if="b.apart">{{ t.sourcesDiffer }}</p>
      <p v-else-if="b.ours">{{ t.ours }}</p>
    </div>
  </Sheet>
</template>

<style scoped>
.basis { padding: var(--space-8) 0; }
h3 { margin: 0; font: var(--strong); color: var(--ink); }
.basis p { display: flex; flex-wrap: wrap; column-gap: var(--space-16); margin: 0; }
/* a finger tall and wide, though they stand in a line of text */
a { display: inline-flex; align-items: center; min-width: 44px; min-height: 44px; text-decoration: underline; text-underline-offset: 3px; }
</style>
