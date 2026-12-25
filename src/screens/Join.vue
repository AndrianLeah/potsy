<script setup lang="ts">
import { onUnmounted, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Pot from "../parts/Pot.vue"
import { api, join, refresh, session } from "../store/session.ts"
import { note } from "../store/trial.ts"
import { useSend } from "../store/send.ts"
import { errorText, t } from "../words/index.ts"

const router = useRouter(), token = String(useRoute().params.token)
const from = ref(""), name = ref(""), gone = ref(""), waiting = ref(false)

async function look(): Promise<void> {
  if (from.value) return
  try {
    const invite = await api<{ from: string; name: string }>("GET", `invite/${encodeURIComponent(token)}`)
    from.value = invite.from; name.value = invite.name; waiting.value = false
  } catch (e) {
    waiting.value = (e as Error).message === "offline"
    if (waiting.value) return
    // Safari forgets who is in after a week away, not the sign-in itself: whoever comes back by the old link goes in
    await refresh()
    if (session.me) await router.replace("/")
    else gone.value = errorText(e)
  }
}
void look()
addEventListener("online", look)
onUnmounted(() => removeEventListener("online", look))

const { wrong, busy, send } = useSend(async () => { await join(token, name.value); note("link", "yes"); await router.replace("/install") })
</script>

<template>
  <form v-if="from" class="page" @submit.prevent="send">
    <Pot :step="2" />
    <h1>{{ t.welcome }}</h1>
    <p class="lead">{{ t.invited(from) }}</p>
    <Field v-model="name" class="first" above :label="t.yourName" icon="family" :wrong="wrong" autocomplete="given-name" maxlength="40" @input="wrong = ''" />
    <Button :busy="busy">{{ t.enter }}</Button>
    <p>{{ t.noPassword }}</p>
  </form>
  <div v-else-if="gone || waiting" class="page">
    <Pot :step="0" />
    <h1>{{ t.notNow }}</h1>
    <p class="lead" role="alert">{{ gone || t.waiting }}</p>
    <Button v-if="gone" second class="first" @click="router.push('/enter')">{{ t.havePin }}</Button>
  </div>
</template>

<style scoped>
.first { margin-top: var(--space-24); }
</style>
