<script setup lang="ts">
import { useRouter } from "vue-router"
import { device } from "../device.ts"
import { reminders, turnOn } from "../store/push.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"

const router = useRouter(), { wrong, busy, send } = useSend(turnOn)
const refused = { iphone: t.offIphone, android: t.offAndroid, computer: t.offComputer }[device]
</script>

<template>
  <div class="reminders" aria-live="polite">
    <Button v-if="reminders === 'off'" :busy="busy" @click="send">{{ t.turnOn }}</Button>
    <p v-else-if="reminders === 'on'">{{ t.areOn }}</p>
    <p v-else-if="reminders === 'refused'">{{ refused }}</p>
    <template v-else-if="device === 'iphone'">
      <p>{{ t.remindersIphone }}</p>
      <Button second @click="router.push('/install')">{{ t.install }}</Button>
    </template>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
  </div>
</template>

<style scoped>
.reminders { display: flex; flex-direction: column; gap: var(--space-12); }
</style>
