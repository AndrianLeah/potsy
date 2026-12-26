<script setup lang="ts">
import { computed, nextTick, ref, watchEffect } from "vue"
import { useRoute, useRouter } from "vue-router"
import { buzz, middle, move, nap, POP, water } from "../effects.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Mark from "../parts/Mark.vue"
import Photo from "../parts/Photo.vue"
import { checksOf, FRESH, lastWater, markOf, now, type Check, type Mark as Kind, placeOf, when } from "../store/home.ts"
import { house, seen } from "../store/house.ts"
import { give, keepPhoto } from "../store/photos.ts"
import { useSend } from "../store/send.ts"
import { change } from "../store/sync.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"

const id = String(useRoute().params.id), router = useRouter(), page = ref<HTMLElement>(), camera = ref<InstanceType<typeof Camera>>()
const plant = computed(() => { const p = house.plant.get(id); return p?.removed ? undefined : p })
// someone else may take it away while it is open
watchEffect(() => { if (seen.rev && !plant.value) void router.replace("/plants") })

const place = computed(() => plant.value && placeOf(plant.value)?.name)
const checks = computed(() => checksOf(id)), who = (a: Check) => t.pair(t.did[a.did], house.member.get(a.member)?.name ?? "")
/** The answer given now, on this visit; and whether that was a moment ago. */
const given = ref(""), early = ref(false)
/** What stands in place of the two buttons. After "still moist" they come back on the next visit: by then it may be dry. */
const said = computed(() => {
  const [last] = checks.value
  if (!last || now.value - last.at > FRESH) return
  if (last.id === given.value) return last.did === "watered" ? t.thanks : t.wait
  return last.did === "watered" ? who(last) : undefined
})
async function answer(kind: Kind, e: Event): Promise<void> {
  buzz(12)
  // read before the button goes
  const finger = middle(e.currentTarget as Element)
  given.value = crypto.randomUUID()
  early.value = true; setTimeout(() => { early.value = false }, 500)
  void change({ table: "answer", id: given.value, add: true, set: { plant: id, kind, at: Date.now() } })
  await nextTick()
  const photo = page.value?.querySelector(".photo")
  if (!photo) return
  if (kind === "watered") void water(finger, photo)
  else nap(photo)
  move(page.value!.querySelector(".checks .fact"), [{ transform: "translateY(-14px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: POP })
}
function undo(): void { buzz(6); void change({ table: "answer", id: checks.value[0]!.id, set: { undone: 1 } }) }

let files: File[] = []
const { wrong, send: add } = useSend(async () => {
  const photo = await keepPhoto(files[0]!)
  give([{ id: photo, plant: id }])
  await change({ table: "plant", id, set: { photo } })
})
</script>

<template>
  <div v-if="plant" ref="page" class="page">
    <Bar to="/plants" :action="t.edit" @action="router.push(`/plant/${id}/edit`)" />
    <Photo :id="plant.photo" large :of="id"><Mark v-if="markOf(id)" :kind="markOf(id)!" /></Photo>
    <template v-if="!plant.photo">
      <Camera ref="camera" from="either" @photos="files = $event; add()" />
      <Link class="add" @click="camera!.open()">{{ t.addPhoto }}</Link>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
    </template>
    <h1>{{ plant.name }}</h1>
    <p class="lead">{{ place ? t.pair(place, lastWater(id)) : first(lastWater(id)) }}</p>
    <div class="answers" aria-live="polite">
      <template v-if="said"><b class="said">{{ said }}</b><!-- it appears under the finger that has just answered: a double tap must not take the answer back --><Link :disabled="early" @click="undo">{{ t.undo }}</Link></template>
      <template v-else><Button second @click="answer('moist', $event)">{{ t.moist }}</Button><Button @click="answer('watered', $event)">{{ t.watered }}</Button></template>
    </div>
    <Group v-if="checks.length" :title="t.lastChecks">
      <div class="facts checks"><Fact v-for="a in checks.slice(0, 6)" :key="a.id" :label="when.day(a.at, now)" :value="who(a)" /></div>
    </Group>
  </div>
</template>

<style scoped>
.answers { display: flex; align-items: center; gap: var(--space-8); min-height: 52px; margin-top: var(--space-4); }
.answers :deep(button.second) { flex: 1; }
.answers > button { flex: 1.35; }
.said { flex: 1; min-width: 0; font: var(--button); overflow-wrap: anywhere; }
.said + button { flex: none; }
.add { align-self: flex-start; margin: -4px 0; }
</style>
