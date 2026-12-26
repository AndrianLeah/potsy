<script setup lang="ts">
import { type Component, computed, nextTick, ref, watch, watchEffect } from "vue"
import { RouterView, useRoute } from "vue-router"
import TabBar from "./parts/TabBar.vue"
import Area from "./screens/Area.vue"
import Names from "./screens/Names.vue"
import Place from "./screens/Place.vue"
import Plant from "./screens/Plant.vue"
import { adding, making } from "./store/adding.ts"
import { places, plants } from "./store/home.ts"
import { house } from "./store/house.ts"
import { list as toCheck, soon } from "./store/today.ts"
import { shown, wide } from "./wide.ts"

const route = useRoute(), main = ref<HTMLElement>(), panel = ref<HTMLElement>()
// a form asks for all the attention of a phone; a computer has room for the menu
const bar = computed(() => (route.meta.form && !wide.value ? undefined : route.meta.tab))

/** The plant beside Today when nobody chose one. Once there it stays, whatever happens to it in the list. */
const plant = ref("")
watch([() => route.path, plants], ([path], [before]) => {
  const is = house.plant.get(plant.value)
  if (path === before && is && !is.removed) return
  plant.value = (toCheck.value.flatMap((g) => g.left)[0] ?? toCheck.value[0]?.looks[0] ?? soon.value[0]?.looks[0])?.plant.id ?? plants.value[0]?.id ?? ""
}, { immediate: true })
/** What stands beside a list as long as nothing was chosen: its page, what the page needs, and the row that leads there. Nothing, if there is nothing to show. */
const FIRST: Record<string, () => [Component, object, string] | undefined> = {
  today: () => (plant.value ? [Plant, { id: plant.value }, `/today/${plant.value}`] : undefined),
  home: () => (places.value[0] ? [Place, { id: places.value[0].id }, `/place/${places.value[0].id}`] : [Area, {}, "/area"]),
  add: () => (adding.plants.length || making.value ? [Names, {}, ""] : undefined),
}
const first = computed(() => (wide.value && route.meta.list ? FIRST[route.meta.tab!]!() : undefined))
const chosen = computed(() => route.matched.at(-1)?.components?.default !== route.meta.list)
watchEffect(() => { shown.value = !first.value ? "" : chosen.value ? route.meta.row ?? route.path : first.value[2] })

// whoever hears the page starts again from its top
watch(() => route.path, (_, before) => { if (before) void nextTick(() => (first.value ? panel.value : main.value)?.focus({ preventScroll: true })) })
</script>

<template>
  <main ref="main" tabindex="-1" :class="{ tabs: bar, two: first }">
    <div v-if="first" class="list"><component :is="route.meta.list" /></div>
    <!-- the same page in both: turning a tablet must not lose what is being written -->
    <div ref="panel" :key="first && !chosen ? first[2] : route.path" :class="first ? 'beside' : 'alone'" :tabindex="first ? -1 : undefined"><component :is="first[0]" v-if="first && !chosen" v-bind="first[1]" /><RouterView v-else /></div>
  </main>
  <TabBar v-if="bar" :on="bar" />
</template>
