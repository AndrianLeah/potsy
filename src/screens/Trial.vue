<script setup lang="ts">
// Step 1 only: a list of things to try on each phone. Step 2 puts Today here, step 5 moves the invitations to Family.
import { computed, onUnmounted, ref } from "vue"
import { device } from "../device.ts"
import Button from "../parts/Button.vue"
import Choice from "../parts/Choice.vue"
import Fact from "../parts/Fact.vue"
import Field from "../parts/Field.vue"
import Link from "../parts/Link.vue"
import PinBox from "../parts/PinBox.vue"
import Reminders from "../parts/Reminders.vue"
import { shrink, type Small } from "../photo.ts"
import { useSend } from "../store/send.ts"
import { api, leave, session } from "../store/session.ts"
import { note, readReminders, results, sendResults } from "../store/trial.ts"
import { lang, t } from "../words/index.ts"

const it = {
  about: "Prove su questo telefono. Quando le hai fatte, manda il risultato.", done: "Fatto", open: "Non ancora",
  link: "Entrare dal link", icon: "Aprirla dalla sua icona", finger: "Entrare con impronta o volto", reminder: "Ricevere un avviso", camera: "Fare una foto", offline: "Aprirla senza rete",
  photo: "Fai una foto", upright: "È dritta", turned: "È storta", stays: "La foto resta su questo telefono.", send: "Manda il risultato", sent: "Mandato",
  family: "Famiglia", invite: "Invita qualcuno", their: "Il suo nome", role: "Chi è", adult: "Adulto", young: "Ragazzo", make: "Crea il link", week: "Vale 7 giorni, per una persona sola.", share: "Condividi il link", copied: "Copiato",
  pin: "PIN per un altro telefono", leave: "Esci",
}
const en: typeof it = {
  about: "Things to try on this phone. When you are done, send the result.", done: "Done", open: "Not yet",
  link: "Enter from the link", icon: "Open it from its icon", finger: "Enter with fingerprint or face", reminder: "Get a reminder", camera: "Take a photo", offline: "Open it without a network",
  photo: "Take a photo", upright: "It is upright", turned: "It is turned", stays: "The photo stays on this phone.", send: "Send the result", sent: "Sent",
  family: "Family", invite: "Invite someone", their: "Their name", role: "Who they are", adult: "Adult", young: "Young person", make: "Create the link", week: "Valid for 7 days, for one person only.", share: "Share the link", copied: "Copied",
  pin: "PIN for another phone", leave: "Sign out",
}
const w = lang === "it" ? it : en

void readReminders()
const look = () => { if (!document.hidden) void readReminders() }
document.addEventListener("visibilitychange", look)
const timer = setInterval(look, 5000)
onUnmounted(() => { document.removeEventListener("visibilitychange", look); clearInterval(timer) })

const reminders = computed(() => Object.keys(results).filter((k) => k.startsWith("reminder-")).length)
const checks = computed(() => [
  ["link", w.link], ["icon", w.icon], ...(device === "android" ? [["finger-in", w.finger]] : []), ["camera", w.camera], ["offline", w.offline],
].map(([k, label]) => ({ label: label!, done: k! in results })))

const photo = ref<Small & { url: string }>()
const { wrong: photoWrong, send: takePhoto } = useSend(async () => {
  const file = input.value?.files?.[0]
  if (!file) return
  const small = await shrink(file)
  if (photo.value) URL.revokeObjectURL(photo.value.url)
  photo.value = { ...small, url: URL.createObjectURL(small.blob) }
  input.value!.value = ""
})
const input = ref<HTMLInputElement>()
function judge(how: "upright" | "turned"): void {
  const { blob, width, height } = photo.value!
  note("camera", `${how} ${Math.round(blob.size / 1000)} KB ${width}x${height}`)
  URL.revokeObjectURL(photo.value!.url); photo.value = undefined
}

const sent = ref(false)
const { wrong: sendWrong, busy: sending, send: report } = useSend(async () => { sent.value = false; await sendResults(); sent.value = true })

const inviting = ref(false), name = ref(""), role = ref<"adult" | "young">("adult"), link = ref(""), copied = ref(false)
const { wrong: inviteWrong, busy: making, send: invite } = useSend(async () => { link.value = (await api<{ link: string }>("POST", "invite", { name: name.value, role: role.value })).link })
async function share(): Promise<void> {
  if (navigator.share) { await navigator.share({ url: link.value }).catch(() => {}); return }
  await navigator.clipboard.writeText(link.value)
  copied.value = true
}
function another(): void { inviting.value = true; link.value = ""; name.value = ""; copied.value = false }

const { wrong: leaveWrong, send: goOut } = useSend(leave)

const pin = ref("")
const { wrong: pinWrong, send: makePin } = useSend(async () => { pin.value = (await api<{ pin: string }>("POST", "pin", {})).pin })
</script>

<template>
  <div class="page">
    <h1>{{ t.hello(session.me?.name ?? "") }}</h1>
    <p class="lead">{{ w.about }}</p>
    <div>
      <Fact v-for="c in checks" :key="c.label" :label="c.label" :value="c.done ? w.done : w.open" :open="!c.done" />
      <Fact :label="w.reminder" :value="reminders ? String(reminders) : w.open" :open="!reminders" />
    </div>
    <Reminders />

    <input ref="input" type="file" accept="image/*" capture="environment" hidden @change="takePhoto" />
    <template v-if="photo">
      <img :src="photo.url" alt="" />
      <p>{{ w.stays }}</p>
      <div class="two"><Button @click="judge('upright')">{{ w.upright }}</Button><Button second @click="judge('turned')">{{ w.turned }}</Button></div>
    </template>
    <Button v-else second @click="input!.click()">{{ w.photo }}</Button>
    <p v-if="photoWrong" role="alert">{{ photoWrong }}</p>
    <Button second :busy="sending" @click="report">{{ w.send }}</Button>
    <p v-if="sent || sendWrong" role="status">{{ sendWrong || w.sent }}</p>

    <h2>{{ w.family }}</h2>
    <template v-if="session.me?.role === 'adult'">
      <template v-if="link">
        <p class="link">{{ link }}</p>
        <p>{{ w.week }}</p>
        <Button @click="share">{{ copied ? w.copied : w.share }}</Button>
        <Button second @click="another">{{ w.invite }}</Button>
      </template>
      <form v-else-if="inviting" class="page" @submit.prevent="invite">
        <Field v-model="name" above :label="w.their" icon="family" :wrong="inviteWrong" autocomplete="off" maxlength="40" />
        <Choice v-model="role" :label="w.role" :options="[['adult', w.adult], ['young', w.young]]" />
        <Button :busy="making">{{ w.make }}</Button>
      </form>
      <Button v-else second @click="another">{{ w.invite }}</Button>
    </template>
    <PinBox v-if="pin" :pin="pin" />
    <Button second @click="makePin">{{ w.pin }}</Button>
    <p v-if="pinWrong" role="alert">{{ pinWrong }}</p>
    <Link @click="goOut">{{ w.leave }}</Link>
    <p v-if="leaveWrong" role="alert">{{ leaveWrong }}</p>
  </div>
</template>

<style scoped>
h2 { margin-top: var(--space-24); font: var(--heading); }
img { display: block; width: 100%; border-radius: var(--corner); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-8); }
.link { overflow-wrap: anywhere; user-select: all; color: var(--ink); }
</style>
