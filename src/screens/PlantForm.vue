<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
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
import { goBack } from "../router.ts"
import { isCommon, type Match } from "../store/catalogue.ts"
import { freeName, placeOf, places, plants } from "../store/home.ts"
import { house } from "../store/house.ts"
import { changed } from "../store/merge.ts"
import { discard, give, keepPhoto } from "../store/photos.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { change } from "../store/sync.ts"
import { t } from "../words/index.ts"

const id = String(useRoute().params.id), router = useRouter(), old = house.plant.get(id), parent = `/plant/${id}`
if (!old) void router.replace("/plants")

const name = ref(old?.name ?? ""), type = ref(old?.type ?? null), species = ref(old?.species ?? null), wild = ref(old?.wild ?? null), photo = ref(old?.photo ?? null), pot = ref(old?.pot ?? "medium"), place = ref<string>((old && placeOf(old)?.id) ?? "")
const camera = ref<InstanceType<typeof Camera>>(), choosing = ref<"what" | "type">(), removing = ref(false)
const where = computed((): [string, string][] => [...places.value.map((p): [string, string] => [p.id, p.name]), ["", t.noPlace]])
const pots = (["small", "medium", "large", "ground"] as const).map((k) => [k as Plant["pot"], t.pots[k]] as const)

function is(m: Match): void {
  // "Plant 3" was only waiting for a better name
  if (name.value === t.plantNo(Number(/\d+/.exec(name.value)?.[0]))) name.value = freeName(m.name, plants.value.map((p) => p.name))
  species.value = m.species; type.value = m.type; wild.value = m.wild || null; choosing.value = undefined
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
  const now: Partial<Plant> = { name: name.value.trim() || old!.name, type: type.value, species: species.value, wild: wild.value, place: place.value || null, pot: pot.value, photo: photo.value }
  const set = changed({ ...old!, place: placeOf(old!)?.id ?? null }, now)
  if (set.photo) { give([{ id: set.photo, plant: id }]); const before = kept; kept = set.photo; unused(before) }
  if (Object.keys(set).length) await change({ table: "plant", id, set })
  goBack(parent)
}
async function remove(): Promise<void> {
  await change({ table: "plant", id, set: { removed: 1 } })
  await router.replace("/plants")
}
</script>

<template>
  <form v-if="old" class="page" @submit.prevent="save">
    <Bar :to="parent" />
    <Photo :id="photo" large />
    <Camera ref="camera" from="either" @photos="files = $event; shoot()" />
    <Link type="button" class="photo-link" @click="camera!.open()">{{ photo ? t.changePhoto : t.addPhoto }}</Link>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
    <Field v-model="name" :label="t.plantName" above icon="plants" autocomplete="off" maxlength="40" />
    <div class="facts">
      <Fact go :label="t.whatAsk" :value="species ?? t.notSure" :open="!species" @click="choosing = 'what'" />
      <Fact v-if="!isCommon(species)" go :label="t.type" :value="type ? t.types[type][0]! : t.notSure" :open="!type" @click="choosing = 'type'" />
    </div>
    <Group :title="t.place"><Choice v-model="place" :label="t.place" :options="where" /></Group>
    <Group :title="t.pot"><Choice v-model="pot" :label="t.pot" :options="pots" /></Group>
    <Button class="last" :busy="busy">{{ t.save }}</Button>
    <Link v-if="session.me?.role === 'adult'" type="button" class="bad" @click="removing = true">{{ t.removePlant }}</Link>
    <What v-if="choosing === 'what'" :type="species ? null : type" @close="choosing = undefined" @match="is" @type="onlyType" />
    <TypeSheet v-if="choosing === 'type'" :type="type" @close="choosing = undefined" @choose="type = $event; choosing = undefined" />
    <Remove v-if="removing" :name="old.name" @yes="remove" @no="removing = false" />
  </form>
</template>

<style scoped>
.photo-link { align-self: flex-start; margin: -4px 0; }
.last { margin-top: var(--space-24); }
.bad { align-self: flex-start; color: var(--bad); }
</style>
