<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watchEffect } from "vue"
import { useRouter } from "vue-router"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Camera from "../parts/Camera.vue"
import Icon from "../parts/Icon.vue"
import Link from "../parts/Link.vue"
import Photo from "../parts/Photo.vue"
import Looking from "../parts/Looking.vue"
import What from "../parts/What.vue"
import Small from "../parts/Small.vue"
import Tool from "../parts/Tool.vue"
import { rankOf } from "../../shared/species.ts"
import { useDrop } from "../drop.ts"
import { adding, addPhotos, allMade, type Draft, is, making, named, onlyType, photoWrong, typed, unasked } from "../store/adding.ts"
import { plants } from "../store/home.ts"
import { discard } from "../store/photos.ts"
import { scientific } from "../store/catalogue.ts"
import { looking, lookingAt, recognise, trouble } from "../store/recognise.ts"
import { t } from "../words/index.ts"

const router = useRouter(), camera = ref<InstanceType<typeof Camera>>(), asked = ref("")
let here = true
useDrop((files) => { void addPhotos(files) })
onBeforeUnmount(() => { here = false })
// nothing left to name
watchEffect(() => { if (!adding.plants.length && !making.value && router.currentRoute.value.path === "/add/names") void router.replace("/add") })
const names = computed(() => named(plants.value.map((p) => p.name))), typing = computed(() => adding.plants.find((p) => p.id === asked.value))
function drop(p: Draft): void { adding.plants = adding.plants.filter((x) => x.id !== p.id); if (p.photo) void discard(p.photo) }
// the last time it did not work: perhaps now
void recognise()
/** Those that a photo told: a name written by hand is not one of them, nor is a family, which says little. */
const known = computed(() => adding.plants.filter((p) => p.species && rankOf(p.species) !== "family" && p.guesses.some((m) => m.species === p.species)).length)
const what = (p: Draft) => p.species ? scientific(p.species) : (p.type ? t.types[p.type][0]! : p.asked ? t.dontKnow : t.whatAsk)
const going = ref(false)
async function next(): Promise<void> {
  if (going.value) return
  const wait = making.value > 0
  going.value = true; await allMade(); going.value = false
  // one of them could not be opened: that is to be read first
  if (!(wait && photoWrong.value) && adding.plants.length && here) void router.push("/add/where")
}
</script>

<template>
  <form class="page split" @submit.prevent="next">
    <div class="head">
      <Bar to="/add" />
      <h1>{{ t.whatTitle }}</h1>
      <p class="lead">{{ known ? t.count.recognised(known, adding.plants.length) : t.whatAbout }}</p>
    </div>
    <div class="half far">
      <div>
        <div v-for="(p, i) in adding.plants" :key="p.id" class="plant">
          <Photo :id="p.photo"><Looking v-if="lookingAt === p.id" /></Photo>
          <div>
            <input v-model="p.name" :aria-label="t.plantName" :placeholder="looking && unasked(p) ? t.lookingFor : names[i]" autocomplete="off" maxlength="40" @change="typed(p)" />
            <Link type="button" class="what" :class="{ known: p.species }" @click="asked = p.id">{{ what(p) }}<Icon name="go" class="end" /></Link>
          </div>
          <Tool name="close" :label="`${t.remove} ${names[i]}`" @click="drop(p)" />
        </div>
        <div v-for="n in making" :key="n" class="plant coming"><Photo :id="null" /></div>
      </div>
    </div>
    <div class="half">
      <p v-if="photoWrong" role="alert">{{ photoWrong }}</p>
      <p v-if="trouble" role="alert">{{ trouble }}</p>
      <Small v-if="known">{{ t.neverEat }}</Small>
      <Camera ref="camera" from="camera" @photos="addPhotos" />
      <Link type="button" @click="camera!.open()">{{ t.anotherPhoto }}</Link>
      <Button :busy="going">{{ t.next }}</Button>
      <Small v-if="known">{{ t.namesBy }}</Small>
      <What v-if="typing" :guesses="typing.guesses" :photo="typing.asked ? null : typing.photo" :looking="looking && unasked(typing)" :type="typing.species ? undefined : typing.type" @close="asked = ''" @match="is(typing, $event); asked = ''" @type="onlyType(typing, $event); asked = ''" />
    </div>
  </form>
</template>

<style scoped>
.plant { display: flex; align-items: center; gap: var(--space-12); padding: var(--space-12) 0; }
.plant + .plant { box-shadow: inset 0 1px 0 var(--line); }
.plant > div { flex: 1; min-width: 0; }
.plant input { width: 100%; height: 44px; padding: 0 var(--space-12); border: 0; border-radius: var(--corner); box-shadow: inset 0 0 0 1px var(--line); background: none; font: var(--lead); }
/* as wide as its row: leaving the field above may write a shorter name here, and the finger must still be on it */
.what { display: flex; align-items: center; width: 100%; overflow-wrap: anywhere; }
/* said already: it is there to be checked, not to be done */
.known { font: var(--small); color: var(--ink2); }
.plant input:focus { outline: 0; box-shadow: inset 0 0 0 1.5px var(--act); }
.plant input::placeholder { color: var(--ink2); opacity: 1; }
.coming { animation: coming 1s ease-in-out infinite alternate; }
@keyframes coming { from { opacity: .4; } }
</style>
