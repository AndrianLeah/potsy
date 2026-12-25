<script setup lang="ts">
import { ref } from "vue"
import { useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Link from "../parts/Link.vue"
import Pot from "../parts/Pot.vue"
import { enterPin, session } from "../store/session.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"

const router = useRouter(), pin = ref("")
const { wrong, busy, send } = useSend(async () => { await enterPin(pin.value); await router.replace("/") })
</script>

<template>
  <form class="page" @submit.prevent="send">
    <Pot :step="5" />
    <h1>Vasetto</h1>
    <p class="lead">{{ t.about }}</p>
    <Field v-model="pin" class="first" :label="t.enterPin" icon="key" :wrong="wrong" inputmode="numeric" autocomplete="one-time-code" maxlength="12" @input="wrong = ''" />
    <Button :busy="busy">{{ t.enter }}</Button>
    <p>{{ t.pinFrom }}</p>
    <Link v-if="!session.home" type="button" @click="router.push('/new')">{{ t.createHome }}</Link>
  </form>
</template>

<style scoped>
.page { padding-top: min(130px, 14vh); }
.first { margin-top: 28px; }
</style>
