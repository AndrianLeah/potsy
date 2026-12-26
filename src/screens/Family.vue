<script setup lang="ts">
import { ref } from "vue"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Choice from "../parts/Choice.vue"
import Field from "../parts/Field.vue"
import PinBox from "../parts/PinBox.vue"
import Row from "../parts/Row.vue"
import { members } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { t } from "../words/index.ts"

const inviting = ref(false), name = ref(""), role = ref<"adult" | "young">("adult"), link = ref(""), copied = ref(false), pin = ref("")
const { wrong, busy, send: invite } = useSend(async () => { link.value = (await api<{ link: string }>("POST", "invite", { name: name.value, role: role.value })).link })
async function share(): Promise<void> {
  if (navigator.share) { await navigator.share({ url: link.value }).catch(() => {}); return }
  await navigator.clipboard.writeText(link.value)
  copied.value = true
}
function another(): void { inviting.value = true; link.value = ""; name.value = ""; copied.value = false }
const { wrong: pinWrong, busy: pinBusy, send: makePin } = useSend(async () => { pin.value = (await api<{ pin: string }>("POST", "pin", {})).pin })
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar to="/home" />
      <h1>{{ t.family }}</h1>
      <p class="lead">{{ t.everyoneSees }}</p>
      <div>
        <Row v-for="m in members" :key="m.id" :letter="[...m.name][0]?.toUpperCase()" :title="m.name" :detail="m.role === 'adult' ? t.adult : t.youngAbout" />
      </div>
    </div>
    <div class="half">
      <template v-if="session.me?.role === 'adult'">
        <template v-if="link">
          <p class="link">{{ link }}</p>
          <p>{{ t.linkWeek }}</p>
          <Button @click="share">{{ copied ? t.copied : t.shareLink }}</Button>
          <Button second @click="another">{{ t.invite }}</Button>
        </template>
        <form v-else-if="inviting" class="page" @submit.prevent="invite">
          <Field v-model="name" above :label="t.theirName" icon="family" :wrong="wrong" autocomplete="off" maxlength="40" @input="wrong = ''" />
          <Choice v-model="role" :label="t.whoIs" :options="[['adult', t.adult], ['young', t.young]]" />
          <Button :busy="busy">{{ t.makeLink }}</Button>
        </form>
        <Button v-else second @click="another">{{ t.invite }}</Button>
      </template>
      <PinBox v-if="pin" :pin="pin" />
      <Button second :busy="pinBusy" @click="makePin">{{ t.otherPin }}</Button>
      <p v-if="pinWrong" role="alert">{{ pinWrong }}</p>
      <p>{{ t.linkAndPin }}</p>
    </div>
  </div>
</template>

<style scoped>
.link { overflow-wrap: anywhere; user-select: all; color: var(--ink); }
</style>
