<script setup lang="ts">
// Out of the open family, or the whole family into the bin: each says first what happens then.
import { computed, ref } from "vue"
import { leaveFamily, openName, removeFamily } from "../store/families.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { t } from "../words/index.ts"
import Link from "./Link.vue"
import Remove from "./Remove.vue"

const asked = ref<"leave" | "remove">(), adult = session.me?.role === "adult"
const says = computed(() => (asked.value === "leave" ? { title: t.families.leaveAsk(openName.value), about: t.families.leaveAbout, yes: t.families.leaveYes } : { title: t.families.removeAsk(openName.value), about: t.families.removeAbout, yes: t.families.removeYes }))
const { wrong, busy, send } = useSend(() => (asked.value === "leave" ? leaveFamily() : removeFamily()))
function ask(what: "leave" | "remove"): void { wrong.value = ""; asked.value = what }
</script>

<template>
  <Link type="button" class="bad part" @click="ask('leave')">{{ t.families.leave }}</Link>
  <Link v-if="adult" type="button" class="bad" @click="ask('remove')">{{ t.families.remove }}</Link>
  <Remove v-if="asked" :name="openName" v-bind="says" :busy="busy" :wrong="wrong" @yes="send" @no="asked = undefined" />
</template>
