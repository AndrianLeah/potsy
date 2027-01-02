<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import { outside } from "../../shared/base.ts"
import { cropOf } from "../../shared/crops.ts"
import type { Plant } from "../../shared/types.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Choice from "../parts/Choice.vue"
import Fact from "../parts/Fact.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Remove from "../parts/Remove.vue"
import TypeSheet from "../parts/TypeSheet.vue"
import What from "../parts/What.vue"
import { goBack } from "../back.ts"
import { become, isCommon, type Match, rename, scientific } from "../store/catalogue.ts"
import { placeOf, places, plants } from "../store/home.ts"
import { house } from "../store/house.ts"
import { changed } from "../store/merge.ts"
import { discard, give, keepPhoto } from "../store/photos.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"

const id = String(useRoute().params.id), router = useRouter(), old = house.plant.get(id), parent = `/plant/${id}`
if (!old) void router.replace("/plants")

const name = ref(old?.name ?? ""), type = ref(old?.type ?? null), species = ref(old?.species ?? null), wild = ref(old?.wild ?? null), photo = ref(old?.photo ?? null), pot = ref(old?.pot ?? "medium"), place = ref<string>((old && placeOf(old)?.id) ?? ""), amount = ref(old?.amount ?? "")
const camera = ref<InstanceType<typeof Camera>>(), choosing = ref<"what" | "type">(), removing = ref(false)
const where = computed((): [string, string][] => [...places.value.map((p): [string, string] => [p.id, p.name]), ["", t.noPlace]])
/** Outside there may be a raised bed too. */
const open = computed(() => outside(places.value.find((p) => p.id === place.value))), crop = computed(() => open.value && cropOf({ species: species.value, type: type.value }) !== undefined)
const pots = computed(() => (["small", "medium", "large", ...(open.value || pot.value === "bed" ? ["bed" as const] : []), "ground"] as const).map((k) => [k as Plant["pot"], k === "bed" ? t.bedPot : t.pots[k]] as const))

async function is(m: Match): Promise<void> {
  const was = { name: name.value, species: species.value }, now = become(m)
  species.value = now.species; type.value = now.type; wild.value = now.wild; choosing.value = undefined
  const is = await rename(m, was, plants.value.map((p) => p.name))
  // unless it was written meanwhile
  if (name.value === was.name) name.value = is
}
function onlyType(is: Plant["type"]): void { species.value = wild.value = null; type.value = is; choosing.value = undefined }

let files: File[] = []
const { wrong, busy, send: shoot } = useSend(async () => { const before = photo.value; photo.value = await keepPhoto(files[0]!); unused(before) })
/** The photo the plant has: another one chosen here and not saved does not stay on the phone. */
let kept = old?.photo ?? null
function unused(id: string | null): void { if (id && id !== kept) void discard(id) }
onBeforeUnmount(() => { unused(photo.value) })
async function save(): Promise<void> {
  if (busy.value) return
  const now: Partial<Plant> = { name: name.value.trim() || old!.name, type: type.value, species: species.value, wild: wild.value, place: place.value || null, pot: pot.value, photo: photo.value, amount: amount.value.trim() || null }
  const before = placeOf(old!)?.id ?? null, set = changed({ ...old!, place: before }, now)
  // how far from the window it stood says nothing of another room
  if (old!.near && (place.value || null) !== before) set.near = null
  // the one before stays among its photos
  if (set.photo) kept = set.photo
  if (Object.keys(set).length) await change({ table: "plant", id, set }, ...give(set.photo ? [{ id: set.photo, plant: id }] : []))
  goBack(router, parent)
}
async function remove(): Promise<void> {
  await change({ table: "plant", id, set: { removed: Date.now() } })
  await router.replace("/plants")
}
</script>

<template>
  <form v-if="old" class="page beside form" @submit.prevent="save">
    <Bar :to="parent" />
    <div class="picture">
      <Photo :id="photo" large />
      <Camera ref="camera" from="either" @photos="files = $event; shoot()" />
      <Link type="button" class="photo-link" @click="camera!.open()">{{ photo ? t.changePhoto : t.addPhoto }}</Link>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
    </div>
    <div class="half">
      <Field v-model="name" :label="t.plantName" above icon="plants" autocomplete="off" maxlength="40" />
      <div class="facts">
        <Fact go :label="t.scientific" :value="species ? scientific(species) : t.notSure" :open="!species" @click="choosing = 'what'" />
        <Fact v-if="!isCommon(species)" go :label="t.type" :value="type ? t.types[type][0]! : t.notSure" :open="!type" @click="choosing = 'type'" />
      </div>
      <Group :title="t.place"><Choice v-model="place" :label="t.place" :options="where" /></Group>
      <Group :title="t.pot"><Choice v-model="pot" :label="t.pot" :options="pots" /></Group>
      <Field v-if="crop" v-model="amount" :label="t.amount" above icon="sow" class="part" autocomplete="off" maxlength="20" />
      <Button class="part" :busy="busy">{{ t.save }}</Button>
      <Link v-if="session.me?.role === 'adult'" type="button" class="bad" @click="removing = true">{{ t.removePlant }}</Link>
      <What v-if="choosing === 'what'" :photo="photo" :type="species ? undefined : type" @close="choosing = undefined" @match="is" @type="onlyType" />
      <TypeSheet v-if="choosing === 'type'" :type="type" @close="choosing = undefined" @choose="type = $event; choosing = undefined" />
      <Remove v-if="removing" :name="old.name" :about="t.toBin" @yes="remove" @no="removing = false" />
    </div>
  </form>
</template>

<style scoped>
.photo-link { align-self: flex-start; }
.picture { display: contents; }
@media (min-width: 720px) {
  .page.form { grid-template: "bar bar" auto "photo half" 1fr / minmax(0, 1fr) minmax(0, 1fr); }
  .picture { display: flex; flex-direction: column; gap: var(--space-12); min-width: 0; }
  .form > .half { max-width: var(--column); }
}
/* a phone on its side: the word that changes the photo is on the screen with it */
@media (min-width: 720px) and (height < 500px) { .beside.form .photo.large, .beside.form .photo.large:not(:has(img)) { height: calc(100dvh - 144px); } }
/* upright there is less room: the photo is small, and the fields are not */
@media (min-width: 720px) and (min-height: 500px) and (orientation: portrait), (min-width: 720px) and (max-width: 999px) and (min-height: 500px) { .page.form { grid-template-columns: 320px minmax(0, 1fr); } }
</style>
