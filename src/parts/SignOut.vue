<script setup lang="ts">
import { ref } from "vue"
import { unfinished } from "../store/adding.ts"
import { useSend } from "../store/send.ts"
import { signOut } from "../store/sync.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"

const { wrong, busy, send: leave } = useSend(signOut), warned = ref(false)
/** Plants without a name yet would be lost: said once, then it is up to the person. */
function out(): void { if (unfinished() && !warned.value) warned.value = true; else void leave() }
</script>

<template>
  <Link class="part" :disabled="busy" @click="out">{{ t.signOut }}</Link>
  <p v-if="wrong || warned" role="alert">{{ wrong || t.leaveLoses(t.count.unfinished(unfinished())) }}</p>
</template>
