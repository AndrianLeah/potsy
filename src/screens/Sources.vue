<script setup lang="ts">
// Whose data this is, with the licence of each: most of them ask for it.
import Bar from "../parts/Bar.vue"
import { t } from "../words/index.ts"

const BY = "CC BY 4.0", { credits } = t
const all: { what: string; who: string; at: string }[] = [
  { what: credits.species, who: `World Checklist of Vascular Plants, Royal Botanic Gardens, Kew, ${BY}`, at: "https://powo.science.kew.org/about-wcvp" },
  { what: credits.wild, who: `Ecological Indicator Values for Europe 1.0, J. Dengler et al. 2023, ${BY}`, at: "https://doi.org/10.3897/VCS.98324" },
  { what: credits.names, who: "Wikidata, CC0", at: "https://www.wikidata.org/" },
  { what: credits.photos, who: "Pl@ntNet", at: "https://plantnet.org/" },
  { what: credits.weather, who: `Open-Meteo.com, ${BY}`, at: "https://open-meteo.com/" },
  { what: credits.towns, who: `GeoNames, ${BY}`, at: "https://www.geonames.org/" },
  { what: credits.font, who: "Google Sans Flex, SIL Open Font License 1.1", at: "https://fonts.google.com/specimen/Google+Sans+Flex" },
]
</script>

<template>
  <div class="page">
    <Bar to="/settings" />
    <h1>{{ t.sources }}</h1>
    <div class="facts">
      <div class="own"><b>{{ credits.care }}</b><span>{{ credits.own }}</span></div>
      <a v-for="s in all" :key="s.what" :href="s.at" target="_blank" rel="noopener"><b>{{ s.what }}</b><span>{{ s.who }}</span></a>
    </div>
    <p>{{ t.adapted }} <a class="licence" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">{{ BY }}</a></p>
  </div>
</template>

<style scoped>
.facts > * { display: block; padding: var(--space-12) 0; overflow-wrap: anywhere; }
b { display: block; font: var(--name); }
span { display: block; font: var(--small); color: var(--ink2); }
a span { text-decoration: underline; text-underline-offset: 3px; }
p { margin-top: var(--space-12); font: var(--small); color: var(--ink2); }
.licence { display: inline-flex; align-items: center; min-height: 44px; min-width: 44px; text-decoration: underline; text-underline-offset: 3px; }
</style>
