<script setup lang="ts">
import { ref } from "vue"
import { device, installed } from "../device.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Group from "../parts/Group.vue"
import Reminders from "../parts/Reminders.vue"
import Row from "../parts/Row.vue"
import Switch from "../parts/Switch.vue"
import { addPasskey, canUseFinger, finger, removePasskey } from "../store/passkey.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { signOut } from "../store/sync.ts"
import { t } from "../words/index.ts"

const reader = ref(false), toInstall = !installed && device !== "computer"
void canUseFinger().then((yes) => { reader.value = yes })
const { send: turn, wrong: turnWrong } = useSend(() => (finger.value ? removePasskey() : addPasskey()))
const { wrong, busy, send: leave } = useSend(signOut)
</script>

<template>
  <div class="page">
    <Bar to="/home" />
    <h1>{{ t.settings }}</h1>
    <p class="lead">{{ session.me?.name }}</p>
    <Group :title="t.alerts"><Reminders /></Group>
    <Group v-if="reader || toInstall" :title="t.app">
      <Switch v-if="reader" :label="t.withFinger" :on="finger !== ''" @click="turn" />
      <p v-if="turnWrong" role="alert">{{ turnWrong }}</p>
      <Row v-if="toInstall" icon="addbox" :title="t.install" to="/install" />
    </Group>
    <Button class="last" second :busy="busy" @click="leave">{{ t.signOut }}</Button>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
  </div>
</template>

<style scoped>
.last { margin-top: var(--space-24); }
</style>
