<script setup lang="ts">
// Choosing one's own picture: a drawing, or the letter again, is one tap and done; a photo goes on to a page of its own.
import { computed, onBeforeUnmount, ref } from "vue"
import { useRouter } from "vue-router"
import { type Drawing as Name, DRAWINGS } from "../../shared/drawings.ts"
import { choose, ownPicture, take, taking } from "../store/picture.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Camera from "./Camera.vue"
import Drawing from "./Drawing.vue"
import Link from "./Link.vue"
import Sheet from "./Sheet.vue"

const emit = defineEmits<{ close: [] }>(), wanted = ref<Name | null>(null)
const { wrong, busy, send } = useSend(async () => { await choose(wanted.value); emit("close") })
/** The one that was tapped is marked at once. */
const marked = computed(() => (busy.value ? wanted.value : ownPicture.value))
const router = useRouter(), camera = ref<InstanceType<typeof Camera>>(), album = ref<InstanceType<typeof Camera>>()
/** The photo that is wanted, until something else is. */
let file: File | undefined
onBeforeUnmount(() => { file = undefined })
const { wrong: closed, busy: opening, send: open } = useSend(async () => { const one = file!; await take(one); if (file !== one) { taking.value = undefined; return } await router.push(`/family/${session.me!.id}/photo`) })
function tap(one: Name | null): void { file = undefined; if (!busy.value) wanted.value = one; closed.value = ""; void send() }
function chosen(files: File[]): void { if (opening.value) return; file = files[0]!; wrong.value = ""; void open() }
</script>

<template>
  <Sheet broad :title="t.picture.yours" @close="emit('close')">
    <p>{{ t.picture.seen }}</p>
    <div class="all">
      <button v-for="name in DRAWINGS" :key="name" type="button" :aria-label="t.picture.names[name]" :aria-pressed="marked === name" @click="tap(name)"><Drawing :name="name" /></button>
    </div>
    <p v-if="wrong || closed" role="alert">{{ wrong || closed }}</p>
    <div class="from">
      <Button second type="button" :busy="opening" @click="camera!.open()">{{ t.picture.take }}</Button>
      <Button second type="button" :busy="opening" @click="album!.open()">{{ t.picture.choose }}</Button>
    </div>
    <Camera ref="camera" from="self" @photos="chosen" />
    <Camera ref="album" from="either" @photos="chosen" />
    <Link v-if="ownPicture" type="button" @click="tap(null)">{{ t.picture.letter }}</Link>
  </Sheet>
</template>

<style scoped>
.all { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--space-12); padding: var(--space-4) 0; }
.all button { aspect-ratio: 1; border-radius: 50%; transition: transform .12s; }
.all button:active { transform: scale(.94); }
.all svg { display: block; width: 100%; height: 100%; border-radius: 50%; }
[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--ground), 0 0 0 5px var(--act); }
.from { display: grid; gap: var(--space-12); }
@media (min-width: 640px) { .from { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 640px) and (height < 500px) { .all { grid-template-columns: repeat(10, minmax(0, 1fr)); gap: var(--space-8); } }
</style>
