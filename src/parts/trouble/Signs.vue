<script setup lang="ts">
// All that one sees on the plant, by the part where it is.
import { computed, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import { signsFor, tagsOf } from "../../../shared/diagnose.ts"
import { isSign, type Sign } from "../../../shared/trouble.ts"
import type { Plant } from "../../../shared/types.ts"
import { placeOf } from "../../store/home.ts"
import { first } from "../../when.ts"
import { troubles } from "../../words/index.ts"
import Bar from "../Bar.vue"
import Button from "../Button.vue"
import Group from "../Group.vue"

const { plant } = defineProps<{ plant: Plant; about: string; parent: string }>()
const emit = defineEmits<{ go: [seen: Sign[]] }>(), w = troubles.value!, route = useRoute(), router = useRouter()
/** From "insects found" on Today those come first. */
const parts = computed(() => { const all = signsFor(tagsOf(plant, placeOf(plant), "")); return route.query.part === "insects" ? [...all.filter(([part]) => part === "insects"), ...all.filter(([part]) => part !== "insects")] : all })
/** In the address, so that it is still there when one comes back. What the plant can no longer have is left out. */
const seen = ref(String(route.query.on ?? "").split(".").filter((s): s is Sign => isSign(s) && parts.value.some(([, all]) => all.includes(s))))
function tick(sign: Sign): void {
  seen.value = seen.value.includes(sign) ? seen.value.filter((s) => s !== sign) : [...seen.value, sign]
  const { on: _, ...query } = route.query
  void router.replace({ query: seen.value.length ? { ...query, on: seen.value.join(".") } : query })
}
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar :to="parent" />
      <h1>{{ w.whatSeen }}</h1>
      <p class="lead">{{ about }}</p>
    </div>
    <div class="half far">
      <Group v-for="[part, all] in parts" :key="part" :title="w.parts[part]">
        <div class="signs"><button v-for="s in all" :key="s" type="button" :aria-pressed="seen.includes(s)" @click="tick(s)">{{ first(w.signs[s]) }}</button></div>
      </Group>
    </div>
    <div class="half stay">
      <Button v-if="seen.length" class="part" @click="emit('go', seen)">{{ w.goOn(seen.length) }}</Button>
      <p v-else class="part">{{ w.tickAll }}</p>
    </div>
  </div>
</template>

<style scoped>
.signs { display: flex; flex-wrap: wrap; gap: var(--space-8); }
.signs button { min-width: 44px; min-height: 44px; padding: var(--space-8) var(--space-12); border-radius: var(--corner); box-shadow: inset 0 0 0 1px var(--line); font: var(--body); text-align: left; overflow-wrap: anywhere; }
.signs [aria-pressed="true"] { box-shadow: inset 0 0 0 1px var(--act); background: var(--act2); color: var(--onAct2); }
</style>
