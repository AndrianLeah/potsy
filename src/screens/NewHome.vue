<script setup lang="ts">
import { ref } from "vue"
import { useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Pot from "../parts/Pot.vue"
import { createHome } from "../store/session.ts"
import { useSend } from "../store/send.ts"
import { t } from "../words/index.ts"

const router = useRouter(), name = ref(""), setup = ref("")
const { wrong, busy, send } = useSend(async () => { await createHome(setup.value, name.value); await router.replace("/install") })
</script>

<template>
  <form class="page" @submit.prevent="send">
    <div class="half">
      <Pot :step="1" />
      <h1>{{ t.newHome }}</h1>
      <p class="lead">{{ t.newHomeAbout }}</p>
    </div>
    <div class="half">
      <Field v-model="name" class="part" above :label="t.yourName" icon="family" autocomplete="given-name" maxlength="40" />
      <Field v-model="setup" above :label="t.setupCode" icon="key" :wrong="wrong" autocomplete="off" autocapitalize="off" spellcheck="false" @input="wrong = ''" />
      <Button :busy="busy">{{ t.create }}</Button>
    </div>
  </form>
</template>
