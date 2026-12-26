<script setup lang="ts">
import { ref } from "vue"
import { device, installed } from "../device.ts"
import Bar from "../parts/Bar.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Reminders from "../parts/Reminders.vue"
import Row from "../parts/Row.vue"
import Switch from "../parts/Switch.vue"
import Wishes from "../parts/Wishes.vue"
import { adding } from "../store/adding.ts"
import { addPasskey, canUseFinger, finger, removePasskey } from "../store/passkey.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { signOut } from "../store/sync.ts"
import { t } from "../words/index.ts"

const reader = ref(false), toInstall = !installed && device !== "computer"
void canUseFinger().then((yes) => { reader.value = yes })
const { send: turn, wrong: turnWrong } = useSend(() => (finger.value ? removePasskey() : addPasskey()))
const { wrong, busy, send: leave } = useSend(signOut), warned = ref(false)
/** Plants without a name yet would be lost: said once, then it is up to the person. */
function out(): void { if (adding.plants.length && !warned.value) warned.value = true; else void leave() }
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar to="/home" />
      <h1>{{ t.settings }}</h1>
      <p class="lead">{{ session.me?.name }}</p>
      <Group :title="t.alerts"><Reminders /><Wishes /></Group>
    </div>
    <div class="half">
      <Group :title="t.app">
        <Switch v-if="reader" :label="t.withFinger" :on="finger !== ''" @click="turn" />
        <p v-if="turnWrong" role="alert">{{ turnWrong }}</p>
        <Row v-if="toInstall" icon="addbox" :title="t.install" to="/install" />
        <Row icon="plants" :title="t.sources" to="/sources" />
      </Group>
      <Link class="part" :disabled="busy" @click="out">{{ t.signOut }}</Link>
      <p v-if="wrong || warned" role="alert">{{ wrong || t.leaveLoses(t.count.unfinished(adding.plants.length)) }}</p>
    </div>
  </div>
</template>
