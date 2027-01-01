<script setup lang="ts">
import { ref } from "vue"
import { useRouter } from "vue-router"
import { goBack } from "../back.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import LeaveFamily from "../parts/LeaveFamily.vue"
import { openName, renameFamily } from "../store/families.ts"
import { useSend } from "../store/send.ts"
import { exchange } from "../store/sync.ts"
import { t } from "../words/index.ts"

const router = useRouter(), name = ref(openName.value)
const { wrong, busy, send } = useSend(async () => { await renameFamily(name.value); await exchange(); goBack(router, "/family") })
</script>

<template>
  <form class="page aside" @submit.prevent="send">
    <Bar to="/family" />
    <div class="head"><h1>{{ openName }}</h1></div>
    <div class="half">
      <Field v-model="name" class="part" above :label="t.families.called" icon="home" :wrong="wrong" autocomplete="off" maxlength="40" @input="wrong = ''" />
      <Button :busy="busy">{{ t.save }}</Button>
      <LeaveFamily />
    </div>
  </form>
</template>
