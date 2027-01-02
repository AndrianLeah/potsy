<script setup lang="ts">
// How a plant has grown: its photos through time, one after the other.
import { computed, nextTick, onBeforeUnmount, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { isCause } from "../../shared/trouble.ts"
import type { Answer } from "../../shared/types.ts"
import { move } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Remove from "../parts/Remove.vue"
import { growthOf, photosOf, sky, when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { mayTake, shot, takeAway } from "../store/growth.ts"
import { photoUrl } from "../store/photos.ts"
import { useSend } from "../store/send.ts"
import { change, sure } from "../store/sync.ts"
import { today } from "../store/today.ts"
import { nameOf } from "../store/trouble.ts"
import { first, inside } from "../when.ts"
import { lang, loadTrouble, t, troubles } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), parent = `${useRoute().meta.tab === "today" ? "/today" : "/plant"}/${id}`
const plant = computed(() => { const p = house.plant.get(id); return p?.removed ? undefined : p }), all = computed(() => photosOf(id)), own = computed(() => growthOf(id))
watchEffect(() => { if (sure.value && (!plant.value || !all.value.length)) void router.replace(parent) })

const chosen = ref<string>(), photo = ref<InstanceType<typeof Photo>>(), camera = ref<InstanceType<typeof Camera>>(), /** The one asked about, whatever is shown meanwhile. */ removing = ref<Answer>()
const is = computed(() => all.value.find((a) => a.id === chosen.value) ?? all.value[0]), dayOf = (at: number) => first(when.date(sky.value.clock.day(at), today.value))
/** Whose photo it is, or of which problem. */
const what = (a: Answer): string => (troubles.value && isCause(a.note) ? inside(lang, nameOf(a.note)) : house.member.get(a.member)?.name ?? "")
watchEffect(() => { if (all.value.some((a) => a.note)) void loadTrouble().catch(() => {}) })
const mine = computed(() => mayTake(is.value))

/** Which showing is on, none is 0: another one, a tap on a photo or leaving end it. */
const playing = ref(0)
let runs = 0
function choose(id: string): void { playing.value = 0; chosen.value = id }
onBeforeUnmount(() => { playing.value = 0 })
/** From the first to the last, without those of a problem, each long enough to be seen; one that cannot be had without a network is passed over. */
async function play(): Promise<void> {
  const run = playing.value = ++runs
  for (const a of [...own.value].reverse()) {
    const url = await photoUrl(a.id, false)
    if (playing.value !== run) return
    if (!url) continue
    chosen.value = a.id
    await nextTick(); move(photo.value?.$el as Element, [{ opacity: 0.3 }, { opacity: 1 }], { duration: 300 })
    await new Promise((done) => setTimeout(done, 1000))
    if (playing.value !== run) return
  }
  playing.value = 0
}
let files: File[] = []
const { wrong, busy, send: add } = useSend(async () => { const { is } = await shot(plant.value!, files[0]!); await change(...is); choose(is[0]!.id) })
function ask(): void { playing.value = 0; removing.value = is.value }
async function remove(): Promise<void> { const { id: gone } = removing.value!; removing.value = undefined; await takeAway(id, gone) }
</script>

<template>
  <div v-if="plant && is" class="page beside">
    <Bar :to="parent" :action="busy ? undefined : t.growth.add" @action="camera!.open()" />
    <div class="head">
      <h1>{{ t.growth.title }}</h1>
      <p class="lead">{{ plant.name }}</p>
    </div>
    <Photo :id="is.id" ref="photo" large class="part" />
    <div class="half">
      <p role="status">{{ t.pair(dayOf(is.at), what(is)) }}</p>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
      <div v-if="all.length > 1" class="all part"><button v-for="a in all" :key="a.id" type="button" :aria-label="dayOf(a.at)" :aria-current="a.id === is.id || undefined" @click="choose(a.id)"><Photo :id="a.id" /></button></div>
      <Button v-if="own.length > 1" class="part" second @click="play">{{ t.growth.play }}</Button>
      <Link v-if="mine" class="bad" @click="ask">{{ t.growth.remove }}</Link>
      <Remove v-if="removing" :name="plant.name" :title="t.growth.ask" :detail="dayOf(removing.at)" :about="t.growth.about" @yes="remove" @no="removing = undefined" />
      <Camera ref="camera" from="either" @photos="files = $event; add()" />
    </div>
  </div>
</template>

<style scoped>
.all { display: flex; flex-wrap: wrap; gap: var(--space-8); }
.all button { border-radius: var(--corner); }
.all [aria-current] { outline: 2px solid var(--act); outline-offset: 2px; }
@media (min-width: 720px) { .half > button.second { max-width: 440px; } }
/* the photo as high as the screen lets it be */
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) { .photo.large { height: calc(100dvh - 180px); max-height: 720px; aspect-ratio: auto; } }
</style>
