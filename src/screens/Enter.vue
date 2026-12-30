<script setup lang="ts">
import { ref } from "vue"
import { useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Link from "../parts/Link.vue"
import Pot from "../parts/Pot.vue"
import { onward } from "../router.ts"
import { enterWithPasskey, finger } from "../store/passkey.ts"
import { enterPin, session } from "../store/session.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"

const router = useRouter(), pin = ref(""), byPin = ref(finger.value === "")
const { wrong, busy, send } = useSend(async () => { const next = onward(); await (byPin.value ? enterPin(pin.value, next) : enterWithPasskey(next)); await router.replace(next) })
function usePin(): void { wrong.value = ""; byPin.value = true }
</script>

<template>
  <form class="page" @submit.prevent="send">
    <div class="half">
      <Pot :step="5" />
      <h1>Potsy</h1>
      <p class="lead">{{ t.about }}</p>
    </div>
    <div class="half">
      <template v-if="!byPin">
        <Button class="part" :busy="busy">{{ t.withFinger }}</Button>
        <Button second type="button" @click="usePin">{{ t.usePin }}</Button>
        <p v-if="wrong" role="alert">{{ wrong }}</p>
      </template>
      <template v-else>
        <Field v-model="pin" class="part" :label="t.enterPin" icon="key" :wrong="wrong" inputmode="numeric" autocomplete="one-time-code" maxlength="12" @input="wrong = ''" />
        <Button :busy="busy">{{ t.enter }}</Button>
        <p>{{ t.pinFrom }}</p>
        <Link v-if="!session.home" type="button" @click="router.push('/new')">{{ t.createHome }}</Link>
      </template>
    </div>
  </form>
</template>
