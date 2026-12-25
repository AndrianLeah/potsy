<script setup lang="ts">
import { ref } from "vue"
import { useRouter } from "vue-router"
import { installed } from "../device.ts"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Link from "../parts/Link.vue"
import Pot from "../parts/Pot.vue"
import { enterWithPasskey, finger } from "../store/passkey.ts"
import { enterPin, session } from "../store/session.ts"
import { note, results } from "../store/trial.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"

const router = useRouter(), pin = ref(""), byPin = ref(finger.value === "")
const { wrong, busy, send } = useSend(async () => { await (byPin.value ? enterPin(pin.value) : enterWithPasskey())
  if (!byPin.value) note("finger-in", "yes")
  else if (installed && !results["signed-in"]) note("signed-in", "pin")
  await router.replace("/") })
function usePin(): void { wrong.value = ""; byPin.value = true }
</script>

<template>
  <form class="page" @submit.prevent="send">
    <Pot :step="5" />
    <h1>Vasetto</h1>
    <p class="lead">{{ t.about }}</p>
    <template v-if="!byPin">
      <Button class="first" :busy="busy">{{ t.withFinger }}</Button>
      <Button second type="button" class="close" @click="usePin">{{ t.usePin }}</Button>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
    </template>
    <template v-else>
      <Field v-model="pin" class="first" :label="t.enterPin" icon="key" :wrong="wrong" inputmode="numeric" autocomplete="one-time-code" maxlength="12" @input="wrong = ''" />
      <Button :busy="busy">{{ t.enter }}</Button>
      <p>{{ t.pinFrom }}</p>
      <Link v-if="!session.home" type="button" @click="router.push('/new')">{{ t.createHome }}</Link>
    </template>
  </form>
</template>

<style scoped>
.page { padding-top: min(130px, 14vh); }
.first { margin-top: 28px; }
.close { margin-top: -4px; }
</style>
