<script setup lang="ts">
import { ref } from "vue"
import { useSend } from "../store/send.ts"
import { signOut } from "../store/signout.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"

/** What would be lost is said once, then it is up to the person. */
const loses = ref(""), { wrong, busy, send } = useSend(async () => { loses.value = await signOut(loses.value) })
</script>

<template>
  <Link class="part" :disabled="busy" @click="send">{{ t.signOut }}</Link>
  <p v-if="wrong || loses" role="alert">{{ wrong || t.leaveLoses(loses) }}</p>
</template>
