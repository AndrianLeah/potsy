<script setup lang="ts">
import { onUnmounted, ref } from "vue"
import { useRoute, useRouter } from "vue-router"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Pot from "../parts/Pot.vue"
import { none } from "../store/families.ts"
import { api, join, joinToo, refresh, session } from "../store/session.ts"
import { useSend } from "../store/send.ts"
import { changeFamily } from "../store/sync.ts"
import { errorText, t } from "../words/index.ts"

const router = useRouter(), token = String(useRoute().params.token)
interface Invite { from: string; name: string; /** What the family is called, if it has a name. */ family: string | null; /** The family itself, for someone who is in it already. */ in?: string }
const invite = ref<Invite>(), name = ref(""), gone = ref(""), waiting = ref(false)

async function look(): Promise<void> {
  if (invite.value) return
  try {
    const is = await api<Invite>("GET", `invite/${encodeURIComponent(token)}`)
    // Safari forgets who is in after a week away, not the sign-in itself: they go on with the account they have
    if (!session.me) await refresh(`/i/${token}`)
    // or they came in with this very link
    if (is.in) return void changeFamily(is.in)
    name.value = is.name; invite.value = is; waiting.value = false
  } catch (e) {
    waiting.value = (e as Error).message === "offline"
    if (waiting.value) return
    if (!session.me) await refresh(`/i/${token}`)
    gone.value = errorText(e)
  }
}
void look()
addEventListener("online", look)
onUnmounted(() => removeEventListener("online", look))

const { wrong, busy, send } = useSend(async () => {
  if (session.me) await changeFamily(await joinToo(token))
  else { await join(token, name.value); await router.replace("/install") }
})
</script>

<template>
  <form v-if="invite" class="page" @submit.prevent="send">
    <div class="half">
      <Pot :step="session.me ? 3 : 2" />
      <h1>{{ session.me ? t.families.joinAsk(invite.family ?? t.tabs.home) : t.welcome }}</h1>
      <p class="lead">{{ invite.family ? t.families.invited(invite.from, invite.family) : t.invited(invite.from) }}</p>
    </div>
    <div v-if="session.me" class="half">
      <Button class="part" :busy="busy">{{ t.families.join }}</Button>
      <Button type="button" second @click="router.replace('/')">{{ t.families.notNow }}</Button>
      <p v-if="wrong" role="alert">{{ wrong }}</p>
      <p v-if="!none">{{ t.families.stays }}</p>
    </div>
    <div v-else class="half">
      <Field v-model="name" class="part" above :label="t.yourName" icon="family" :wrong="wrong" autocomplete="given-name" maxlength="40" @input="wrong = ''" />
      <Button :busy="busy">{{ t.enter }}</Button>
      <p>{{ t.noPassword }}</p>
      <Button type="button" second class="part" @click="router.push({ path: '/enter', query: { invite: token } })">{{ t.families.known }}</Button>
    </div>
  </form>
  <div v-else-if="gone || waiting" class="page">
    <Pot :step="0" />
    <h1>{{ t.notNow }}</h1>
    <p class="lead" role="alert">{{ gone || t.waiting }}</p>
    <Button v-if="gone" second class="part" @click="session.me ? router.replace('/') : router.push('/enter')">{{ session.me ? t.openApp : t.havePin }}</Button>
  </div>
</template>
