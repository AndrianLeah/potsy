<script lang="ts">
/** The row that was tapped to leave this screen: coming back, its icon plays. */
let left = ""
</script>
<script setup lang="ts">
import { onMounted, ref } from "vue"
import { useRouter } from "vue-router"
import { play } from "../moves.ts"
import Button from "../parts/Button.vue"
import Group from "../parts/Group.vue"
import type { IconName } from "../parts/icons.ts"
import Mosaic from "../parts/Mosaic.vue"
import OpenFamily from "../parts/OpenFamily.vue"
import Row from "../parts/Row.vue"
import { phase, trip } from "../store/away.ts"
import { describe, home, members, places, plants, plantsIn, when } from "../store/home.ts"
import { summary } from "../store/month.ts"
import { wide } from "../wide.ts"
import { t } from "../words/index.ts"

const router = useRouter(), page = ref<HTMLElement>()
const photos = (place: string) => (plantsIn.value.get(place) ?? []).flatMap((p) => p.photo ?? [])
onMounted(() => {
  const row = left && page.value!.querySelector(`a[href="${left}"]`)?.closest(".row")
  if (row) play((row as HTMLElement).dataset.icon as IconName, row)
  left = ""
})
</script>

<template>
  <div ref="page" class="page full">
    <div class="half">
      <header class="top"><div><OpenFamily /><h1>{{ t.tabs.home }}</h1></div></header>
      <Group class="cards" :title="t.places" :action="places.length ? t.newOne : undefined" @action="router.push('/place/new')">
        <Row v-for="p in places" :key="p.id" :icon="p.kind" :data-icon="p.kind" :title="p.name" :detail="describe(p)" :to="`/place/${p.id}`" @click="left = `/place/${p.id}`"><template v-if="wide && photos(p.id).length" #picture><Mosaic :photos="photos(p.id)" /></template></Row>
        <Button v-if="!places.length" second @click="router.push('/place/new')">{{ t.newPlace }}</Button>
      </Group>
    </div>
    <div class="half">
      <Group class="rows" :title="t.forEveryone">
        <Row v-if="plants.length" icon="month" data-icon="month" :title="t.month.title" :detail="summary" to="/month" @click="left = '/month'" />
        <Row icon="area" data-icon="area" :title="t.area" :detail="home?.town ?? t.areaAbout" to="/area" @click="left = '/area'" />
        <Row icon="away" data-icon="away" :title="t.away" :detail="trip && phase !== 'back' ? `${when.date(trip.from)} – ${when.date(trip.to)}` : t.awayAbout" to="/away" @click="left = '/away'" />
        <Row icon="family" data-icon="family" :title="t.family" :detail="t.count.people(members.length)" to="/family" @click="left = '/family'" />
        <Row icon="settings" data-icon="settings" :title="t.settings" :detail="t.settingsAbout" to="/settings" @click="left = '/settings'" />
      </Group>
    </div>
  </div>
</template>
