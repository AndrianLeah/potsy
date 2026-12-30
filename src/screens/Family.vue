<script setup lang="ts">
import { computed, ref } from "vue"
import { useRouter } from "vue-router"
import { DAY } from "../../shared/day.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Choice from "../parts/Choice.vue"
import Field from "../parts/Field.vue"
import LeaveFamily from "../parts/LeaveFamily.vue"
import MoreFamilies from "../parts/MoreFamilies.vue"
import PinBox from "../parts/PinBox.vue"
import Row from "../parts/Row.vue"
import Sheet from "../parts/Sheet.vue"
import { many, openName } from "../store/families.ts"
import { family, lookAtFamily, takeOut } from "../store/family.ts"
import { members, now, when } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { exchange } from "../store/sync.ts"
import { t } from "../words/index.ts"

const router = useRouter(), adult = session.me?.role === "adult", initial = (name: string) => [...name][0]?.toUpperCase()
const inviting = ref(false), name = ref(""), role = ref<"adult" | "young">("adult"), link = ref(""), copied = ref(false), pin = ref("")
const { wrong, busy, send: invite } = useSend(async () => { link.value = (await api<{ link: string }>("POST", "invite", { name: name.value, role: role.value })).link; void look() })
/** Those still on the way in. Without a network they are not shown: nothing could be done with them. */
const look = () => lookAtFamily().catch(() => {})
// whoever has just come in is there too
void look(); void exchange()
const waits = (expires: number) => (expires > now.value ? t.inviteWaits(when.days(Math.max(1, Math.round((expires - now.value) / DAY)))) : t.inviteOver)
const asked = ref(""), guest = computed(() => family.value.invites.find((i) => i.id === asked.value))
const { wrong: againWrong, busy: againBusy, send: again } = useSend(async () => { link.value = (await api<{ link: string }>("POST", "invite", { again: asked.value })).link; copied.value = false; asked.value = ""; void look() })
// the link shown may be the one that now lets nobody in
const { wrong: outWrong, busy: outBusy, send: withdraw } = useSend(async () => { await takeOut("invite", asked.value); link.value = ""; inviting.value = false })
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
      <Bar to="/home" :action="many && adult ? t.edit : undefined" @action="router.push('/family/edit')" />
      <h1>{{ many ? openName : t.family }}</h1>
      <p class="lead">{{ t.everyoneSees }}</p>
      <div>
        <Row v-for="m in members" :key="m.id" :letter="initial(m.name)" :title="m.name" :detail="m.role === 'adult' ? t.adult : t.youngAbout" :to="adult || m.id === session.me?.id ? `/family/${m.id}` : undefined" />
        <Row v-for="i in family.invites" :key="i.id" :letter="initial(i.name)" :title="i.name" :detail="waits(i.expires)" button @click="asked = i.id" />
      </div>
    </div>
    <div class="half">
      <template v-if="adult">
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
      <MoreFamilies v-if="!many" />
      <LeaveFamily v-else-if="!adult" />
      <Sheet v-if="guest" :title="guest.name" @close="asked = ''">
        <p>{{ t.oldLink }}</p>
        <Button :busy="againBusy" @click="again">{{ t.newLink }}</Button>
        <Button second :busy="outBusy" @click="withdraw">{{ t.withdraw }}</Button>
        <p v-if="againWrong || outWrong" role="alert">{{ againWrong || outWrong }}</p>
      </Sheet>
    </div>
  </div>
</template>

<style scoped>
.link { overflow-wrap: anywhere; user-select: all; color: var(--ink); }
</style>
