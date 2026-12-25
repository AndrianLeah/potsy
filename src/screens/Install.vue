<script setup lang="ts">
import { onUnmounted, ref } from "vue"
import { useRouter } from "vue-router"
import { device, installPrompt } from "../device.ts"
import Button from "../parts/Button.vue"
import Row from "../parts/Row.vue"
import Switch from "../parts/Switch.vue"
import { addPasskey, canUseFinger, finger, removePasskey } from "../store/passkey.ts"
import { api } from "../store/session.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"

const router = useRouter(), stay = () => router.replace("/")

// iPhone: the app on the Home Screen has a memory of its own, so it may need a PIN to know who this is.
const pin = ref("")
let expires = 0
async function freshPin(): Promise<void> {
  if (device !== "iphone" || document.hidden || Date.now() < expires - 60_000) return
  await api<{ pin: string; expires: number }>("POST", "pin", {}).then((r) => { pin.value = `${r.pin.slice(0, 3)} ${r.pin.slice(3)}`; expires = r.expires }, () => {})
}
void freshPin()
const timer = setInterval(freshPin, 20_000)
document.addEventListener("visibilitychange", freshPin)
onUnmounted(() => { clearInterval(timer); document.removeEventListener("visibilitychange", freshPin) })

// Android: a finger or a face can stand in for the PIN on this phone.
const reader = ref(false)
void canUseFinger().then((yes) => { reader.value = yes })
const { send: turn } = useSend(() => (finger.value ? removePasskey() : addPasskey()))

const byHand = ref(false)
async function install(): Promise<void> {
  const question = installPrompt.value
  if (!question) { byHand.value = true; return }
  installPrompt.value = null
  await question.prompt()
  if ((await question.userChoice).outcome === "accepted") await stay()
}
</script>

<template>
  <div v-if="device === 'iphone'" class="page">
    <h1>{{ t.reminders }}</h1>
    <p class="lead">{{ t.remindersIphone }}</p>
    <div>
      <Row icon="share" :title="t.share" :detail="t.shareWhere" />
      <Row icon="addbox" :title="t.addHome" :detail="t.addHomeWhere" />
      <Row icon="plants" :title="t.openThere" :detail="t.openTherePin" />
    </div>
    <div class="pin"><b data-testid="pin">{{ pin || "··· ···" }}</b><span>{{ t.pinValid }}</span></div>
    <Button second @click="stay">{{ t.stay }}</Button>
  </div>
  <div v-else class="page">
    <h1>{{ t.install }}</h1>
    <p class="lead">{{ t.installAbout }}</p>
    <Switch v-if="reader" class="reader" :label="t.withFinger" :on="finger !== ''" @click="turn" />
    <Button :class="{ first: !reader }" @click="install">{{ t.installNow }}</Button>
    <p v-if="byHand" role="status">{{ t.installByHand }}</p>
    <Button second class="close" @click="stay">{{ t.stay }}</Button>
  </div>
</template>

<style scoped>
.pin { display: flex; flex-direction: column; align-items: center; gap: var(--space-4); padding: var(--space-16); border-radius: var(--corner); background: var(--act2); color: var(--onAct2); }
.pin b { font: var(--title); font-feature-settings: "tnum"; }
.first { margin-top: var(--space-24); }
.reader { margin-top: var(--space-8); }
.close { margin-top: -4px; }
</style>
