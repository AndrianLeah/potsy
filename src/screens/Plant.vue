<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { changed, sooner } from "../../shared/predict.ts"
import { buzz, middle, move, nap, POP, water } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Care from "../parts/Care.vue"
import Crop from "../parts/Crop.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Looking from "../parts/Looking.vue"
import Mark from "../parts/Mark.vue"
import Photo from "../parts/Photo.vue"
import Repot from "../parts/Repot.vue"
import Row from "../parts/Row.vue"
import Soil from "../parts/Soil.vue"
import Spots from "../parts/Spots.vue"
import Ways from "../parts/Ways.vue"
import Which from "../parts/Which.vue"
import { isCrop, overText } from "../store/garden.ts"
import { type Done, useDone } from "../store/done.ts"
import { checksOf, FRESH, lastWater, markOf, now, type Check, type Mark as Kind, photosOf, placeOf, when } from "../store/home.ts"
import { shot } from "../store/growth.ts"
import { house } from "../store/house.ts"
import { called, movable, unhappy } from "../store/light.ts"
import { nextJob } from "../store/month.ts"
import { useSend } from "../store/send.ts"
import { change, sure } from "../store/sync.ts"
import { lookingAt } from "../store/recognise.ts"
import { repotOf } from "../store/repot.ts"
import { looks, today } from "../store/today.ts"
import { casesOf, nameOf, nextText } from "../store/trouble.ts"
import { shut } from "../router.ts"
import { justChanged } from "../taps.ts"
import { first, inside } from "../when.ts"
import { wide } from "../wide.ts"
import { lang, t, troubles } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), parent = useRoute().meta.tab === "today" ? "/" : "/plants", page = ref<HTMLElement>(), camera = ref<InstanceType<typeof Camera>>()
const plant = computed(() => { const p = house.plant.get(id); return p?.removed ? undefined : p })
// someone else may take it away while it is open
watchEffect(() => { if (sure.value && !plant.value) void router.replace(parent) })

const place = computed(() => plant.value && placeOf(plant.value)?.name)
const checks = computed(() => checksOf(id)), who = (a: Check) => t.pair(t.did[a.did], house.member.get(a.member)?.name ?? "")
/** The answer given now, on this visit. */
const given = ref("")
/** What stands in place of the two buttons. After "still moist" they come back on the next visit: by then it may be dry. */
const last = computed(() => checks.value.find((a) => a.did !== "repotted"))
const said = computed(() => {
  const is = last.value
  if (!is || now.value - is.at > FRESH) return
  if (is.id === given.value) return is.did === "watered" ? t.thanks : t.wait
  return is.did === "watered" ? who(is) : undefined
})
async function answer(kind: Kind, e: Event): Promise<void> {
  if (early.value) return
  buzz(12)
  // read before the button goes
  const finger = middle(e.currentTarget as Element)
  given.value = crypto.randomUUID()
  void change({ table: "answer", id: given.value, add: true, set: { plant: id, kind, at: Date.now() } })
  await nextTick()
  const photo = page.value?.querySelector(".photo")
  if (!photo) return
  if (kind === "watered") void water(finger, photo)
  else nap(photo)
  move(page.value!.querySelector(".checks .fact"), [{ transform: "translateY(-14px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: POP })
}
function undo(id: string): void { if (early.value) return; buzz(6); void change({ table: "answer", id, set: { undone: 1 } }) }
/** Not over after all. */
function goOn(): void { buzz(12); void change({ table: "plant", id, set: { ended: null } }) }

const look = computed(() => looks.value.get(id)), /** In treatment, once the words about it are here. */ treated = computed(() => (troubles.value ? casesOf(id) : []))
/** What there is to say of its pot: it no longer dries as it used to, with how many days it takes now and how many before; or it is the season to look at it. */
const pot = computed(() => {
  const s = look.value?.soil, small = plant.value && repotOf(plant.value), by = !s ? 0 : small?.why === "dries" ? s.past.at(-1)! - sooner(s.past)!.was : Math.max(0, changed(s.past))
  if (s && by) {
    const days = (speed: number) => Math.max(1, Math.round(s.base * Math.exp(speed))), is = days(s.past.at(-1)!), before = days(s.past.at(-1)! - by)
    if (is !== before) return by < 0 ? { icon: "faster" as const, title: t.sooner, why: t.soonerWhy(when.days(is), String(before)) } : { icon: "slower" as const, title: t.later, why: t.laterWhy(when.days(is), String(before)) }
  }
  if (small && small.day <= today.value) return { icon: "pot" as const, title: t.repot.look, why: t.repot.about }
})
const { done, early: soon, tell, undo: back } = useDone(), asked = ref<"pot" | "light">()
function told(is: Done): void { asked.value = undefined; tell(is) }
/** Where it stands there is clearly too little light, or too much: where it would be better, or else what it wants. */
const dark = computed(() => plant.value && unhappy(plant.value))
/** The last three checks say how it goes; the others for whoever asks. */
const whole = ref(false)
/** The row of the list that was tapped to come here was there a moment ago. */
const early = justChanged(() => said.value && last.value!.id, !!(history.state as { back?: string } | null)?.back)

let files: File[] = []
const { wrong, send: add } = useSend(async () => {
  await change(...(await shot(plant.value!, files[0]!)).is)
})
</script>

<template>
  <div v-if="plant" ref="page" class="page full">
    <div class="half now">
      <Bar :to="parent" :action="t.edit" @action="router.push(`/plant/${id}/edit`)" />
      <div class="through picture">
        <Photo :id="plant.photo" large :of="id"><Mark v-if="markOf(id)" :kind="markOf(id)!" /><Looking v-if="lookingAt === id" /></Photo>
        <template v-if="!plant.photo">
          <Camera ref="camera" from="either" @photos="files = $event; add()" />
          <Link class="add" @click="camera!.open()">{{ t.addPhoto }}</Link>
          <p v-if="wrong" role="alert">{{ wrong }}</p>
        </template>
      </div>
      <div class="through what">
        <h1>{{ plant.name }}</h1>
        <Which :plant="plant" />
        <p class="lead">{{ place ? t.pair(place, lastWater(id)) : first(lastWater(id)) }}</p>
        <div class="answers part" aria-live="polite">
          <template v-if="plant.ended"><b class="said">{{ overText(plant) }}</b><Link @click="goOn">{{ t.putBack }}</Link></template>
          <template v-else-if="said"><b class="said">{{ said }}</b><Link :aria-disabled="early || undefined" @click="undo(last!.id)">{{ t.undo }}</Link></template>
          <template v-else><Button second :aria-disabled="early || undefined" @click="answer('moist', $event)">{{ t.moist }}</Button><Button :aria-disabled="early || undefined" @click="answer('watered', $event)">{{ t.watered }}</Button></template>
        </div>
        <Soil v-if="look && wide" :look="look" />
      </div>
    </div>
    <div class="half">
      <Crop v-if="!plant.ended && isCrop(plant)" :plant="plant" />
      <Soil v-if="look && !wide" :look="look" />
      <div class="through rows part">
        <Row v-for="d in done" :key="d.key" :icon="d.icon" :title="d.text"><Link :aria-disabled="soon || undefined" @click="back(d)">{{ t.undo }}</Link></Row>
        <Row v-if="pot && !done.some((d) => d.icon === 'pot')" :button="movable(plant)" :icon="pot.icon" :title="pot.title" :detail="pot.why" @click="movable(plant) && (asked = 'pot')" />
        <Row v-if="dark" button icon="today" :title="dark.much ? t.spots.much : t.spots.little" :detail="dark.better ? t.spots.better(called(dark.better)) : t.spots.wants(t.lights[dark.light])" @click="asked = 'light'" />
        <Ways v-if="!plant.ended" :plant="plant" />
        <Row v-if="nextJob(plant)" icon="month" :title="t.year.title" :detail="nextJob(plant)" :to="`${parent === '/' ? '/today' : '/plant'}/${id}/year`" />
        <Row v-if="photosOf(id).length" icon="pictures" :title="t.growth.title" :detail="t.growth.count(photosOf(id).length)" :to="`${parent === '/' ? '/today' : '/plant'}/${id}/photos`" />
        <Row v-for="c in treated" :key="c.id" icon="insect" :title="troubles!.inCure(inside(lang, nameOf(c.cause)))" :detail="nextText(plant, c)" :to="`${parent === '/' ? '/today' : '/plant'}/${id}/help?cure=${c.cause}`" />
        <Row v-if="!plant.ended" icon="help" :title="treated.length ? troubles!.wrongElse : t.wrong" :detail="shut ? t.errors[shut] : t.wrongAbout" :to="`${parent === '/' ? '/today' : '/plant'}/${id}/help`" />
      </div>
      <Care :plant="plant" @light="asked = 'light'" />
      <Group v-if="checks.length" :title="t.lastChecks" :action="!whole && checks.length > 3 ? t.showMore : undefined" @action="whole = true">
        <div class="facts checks"><Fact v-for="a in checks.slice(0, whole ? 30 : 3)" :key="a.id" :label="when.day(a.at, now)" :value="who(a)" :who="house.member.get(a.member)" /></div>
      </Group>
    </div>
    <Repot v-if="asked === 'pot'" :plant="plant" :same="pot?.icon === 'slower'" @close="asked = undefined" @done="told" />
    <Spots v-if="asked === 'light'" :plant="plant" @close="asked = undefined" @done="told" />
  </div>
</template>

<style scoped>
.answers { display: flex; align-items: center; gap: var(--space-8); min-height: 52px; }
.answers :deep(button.second) { flex: 1; }
/* where the words of one take two lines, the other is as high */
.answers > button { flex: 1.35; align-self: stretch; }
.said { flex: 1; min-width: 0; font: var(--button); overflow-wrap: anywhere; }
.said + button { flex: none; }
.add { align-self: flex-start; }
/* the photo, and beside it all that is asked of it today */
@media (min-width: 720px) and (min-height: 500px) {
  .now { display: grid; grid-template-columns: 360px minmax(0, 1fr); gap: var(--space-12) var(--space-24); align-items: start; }
  .now > .bar { grid-column: 1 / -1; }
  .picture, .what { display: flex; flex-direction: column; gap: var(--space-12); min-width: 0; }
  .picture > .photo { height: 336px; aspect-ratio: auto; }
  h1 { font: var(--big); }
}
/* on its side: all that is asked of it under the photo, and the rest beside them, from the top of the photo */
@media (min-width: 1000px) and (min-height: 500px) and (orientation: landscape) {
  .full { --few: 2; display: grid; grid-template-columns: 440px minmax(0, 1fr); column-gap: var(--space-24); align-items: start; }
  .full > .half { display: flex; flex-direction: column; align-items: stretch; gap: var(--space-12); min-width: 0; }
  .full > .half:not(.now) { padding-top: calc(var(--space-16) + var(--space-24)); }
  .full > .half:not(.now) > :first-child { margin-top: 0; }
  .picture > .photo { height: 300px; }
  /* the link to add one takes its room from it */
  .picture:has(.add) > .photo { height: 244px; }
}
@media (min-width: 1360px) and (min-height: 500px) and (orientation: landscape) {
  .full { grid-template-columns: 520px minmax(0, 1fr); }
  .picture > .photo { height: 360px; }
  .picture:has(.add) > .photo { height: 304px; }
}
/* a phone on its side: the photo as high as the screen, and it stays while the rest scrolls */
@media (min-width: 720px) and (height < 500px) {
  .page.full { grid-template: "bar bar" auto "photo what" auto "photo more" 1fr / minmax(0, 2fr) minmax(0, 3fr); row-gap: var(--space-12); }
  .page > .half.now { display: contents; }
  .now > .bar { grid-area: bar; }
  .picture { grid-area: photo; display: flex; flex-direction: column; gap: var(--space-12); position: sticky; top: calc(var(--space-24) + env(safe-area-inset-top)); }
  .picture > .photo.large { height: calc(100dvh - 104px); }
  .picture > .photo.large:not(:has(img)) { height: calc(100dvh - 160px); }
  .what { grid-area: what; display: flex; flex-direction: column; gap: var(--space-12); min-width: 0; }
  .page > .half:not(.now) { grid-area: more; }
}
</style>
