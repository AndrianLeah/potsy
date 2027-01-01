<script setup lang="ts">
import { computed, ref, watchEffect } from "vue"
import { useRouter } from "vue-router"
import type { Family } from "../../shared/types.ts"
import Avatar from "../parts/Avatar.vue"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Pictures from "../parts/Pictures.vue"
import PinBox from "../parts/PinBox.vue"
import Remove from "../parts/Remove.vue"
import Row from "../parts/Row.vue"
import { goBack } from "../back.ts"
import { family, known, lookAtFamily, takeOut } from "../store/family.ts"
import { when } from "../store/home.ts"
import { house } from "../store/house.ts"
import { useSend } from "../store/send.ts"
import { api, session } from "../store/session.ts"
import { exchange, sure } from "../store/sync.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"

const { id } = defineProps<{ id: string }>(), router = useRouter(), mine = id === session.me?.id, adult = session.me?.role === "adult"
const person = computed(() => { const m = house.member.get(id); return m?.removed ? undefined : m })
// someone else may take them out while this is open; and a young person looks only at themselves
watchEffect(() => { if (!(mine || adult) || (sure.value && !person.value)) void router.replace("/family") })

const { wrong: trouble, send: look } = useSend(lookAtFamily)
void look()
/** Whoever is in a family of others too: a PIN for them would open that one as well. */
const apart = computed(() => known.value && !family.value.accounts.includes(id))
const devices = computed(() => family.value.devices.filter((d) => d.member === id))
const choosing = ref(false), pin = ref(""), { wrong: pinWrong, busy: pinBusy, send: makePin } = useSend(async () => { pin.value = (await api<{ pin: string }>("POST", "pin", { member: id })).pin })

const lost = ref<Family["devices"][number]>(), removing = ref(false)
const { wrong: lostWrong, busy: losing, send: disconnect } = useSend(async () => { await takeOut("device", lost.value!.id); lost.value = undefined })
const { wrong, busy, send: remove } = useSend(async () => { await takeOut("member", id); await exchange(); goBack(router, "/family") })
</script>

<template>
  <div v-if="person" class="page split">
    <div class="head"><Bar to="/family" /></div>
    <div class="half">
      <header class="top">
        <div><h1>{{ person.name }}</h1><p class="lead">{{ person.role === "adult" ? t.adult : t.youngAbout }}</p></div>
        <Avatar :name="person.name" :picture="person.picture" size="large" />
      </header>
      <Button v-if="mine" second @click="choosing = true">{{ t.picture.change }}</Button>
      <PinBox v-if="pin" :pin="pin" />
      <p v-if="apart">{{ t.families.own }}</p>
      <Button v-else second :busy="pinBusy" @click="makePin">{{ mine ? t.otherPin : t.pinFor(person.name) }}</Button>
      <p v-if="pinWrong" role="alert">{{ pinWrong }}</p>
    </div>
    <div class="half">
      <Group v-if="!apart" :title="t.devices">
        <Row v-for="d in devices" :key="d.id" :icon="d.device === 'Computer' ? 'computer' : 'phone'" :title="d.device" :detail="d.here ? t.thisOne : first(t.used(when.ago(d.seen)))">
          <Link v-if="!d.here" @click="lost = d">{{ t.disconnect }}</Link>
        </Row>
        <p v-if="trouble" role="alert">{{ trouble }}</p>
      </Group>
      <Link v-if="adult && !mine" class="bad" @click="removing = true">{{ t.removePerson }}</Link>
      <Pictures v-if="choosing" @close="choosing = false" />
      <Remove v-if="lost" :name="lost.device" :title="lost.device" :about="t.disconnectAbout" :yes="t.disconnect" :busy="losing" :wrong="lostWrong" @yes="disconnect" @no="lost = undefined" />
      <Remove v-if="removing" :name="person.name" :about="t.removePersonAbout" :busy="busy" :wrong="wrong" @yes="remove" @no="removing = false" />
    </div>
  </div>
</template>
