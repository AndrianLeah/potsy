<script setup lang="ts">
import { ref } from "vue"
import { LANGS } from "../../shared/langs.ts"
import { device, installed } from "../device.ts"
import { lively, look, setLively, setLook } from "../look.ts"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Fact from "../parts/Fact.vue"
import Group from "../parts/Group.vue"
import Link from "../parts/Link.vue"
import Pick from "../parts/Pick.vue"
import Reminders from "../parts/Reminders.vue"
import Row from "../parts/Row.vue"
import Switch from "../parts/Switch.vue"
import Wishes from "../parts/Wishes.vue"
import { unfinished } from "../store/adding.ts"
import { download, packed, progress, saveFile } from "../store/download.ts"
import { many, openName } from "../store/families.ts"
import { home, now, when } from "../store/home.ts"
import { addPasskey, canUseFinger, finger, removePasskey } from "../store/passkey.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { signOut } from "../store/sync.ts"
import { MINE, newest, UPDATE } from "../store/version.ts"
import { first } from "../when.ts"
import { chosen, lang, setLang, t } from "../words/index.ts"

/** Each by its own name, for whoever cannot read the one in use. */
const languages = [["", t.asDevice], ...LANGS.map((l) => [l, first(new Intl.DisplayNames(l, { type: "language" }).of(l)!)] as const).sort((a, b) => a[1].localeCompare(b[1]))] as const
const looks = [["", t.asDevice], ["light", t.looks.light], ["dark", t.looks.dark]] as const
const reader = ref(false), toInstall = !installed && device !== "computer"
void canUseFinger().then((yes) => { reader.value = yes })
const { send: turn, wrong: turnWrong } = useSend(() => (finger.value ? removePasskey() : addPasskey()))
const { wrong: packWrong, busy: packing, send: pack } = useSend(download), adult = session.me?.role === "adult"
const share = new Intl.NumberFormat(lang, { style: "percent" })
const { wrong, busy, send: leave } = useSend(signOut), warned = ref(false)
/** Plants without a name yet would be lost: said once, then it is up to the person. */
function out(): void { if (unfinished() && !warned.value) warned.value = true; else void leave() }
</script>

<template>
  <div class="page">
    <div class="half">
      <Bar to="/home" />
      <h1>{{ t.settings }}</h1>
      <p class="lead">{{ session.me?.name }}</p>
      <Group :title="many ? t.inFamily(t.alerts, openName) : t.alerts"><Reminders /><Wishes /><p v-if="many">{{ t.families.each }}</p></Group>
    </div>
    <div class="half">
      <Group :title="t.app">
        <div class="facts">
          <Pick :label="t.language" :options="languages" :value="chosen" @pick="setLang" />
          <Pick :label="t.look" :options="looks" :value="look" @pick="setLook" />
          <Switch :label="t.lively" :on="lively" @click="setLively(!lively)" />
          <Switch v-if="reader" :label="t.withFinger" :on="finger !== ''" @click="turn" />
          <Fact :label="t.version" :value="MINE" />
        </div>
        <p v-if="turnWrong" role="alert">{{ turnWrong }}</p>
        <Row v-if="toInstall" icon="addbox" :title="t.install" to="/install" />
        <Row v-if="newest" icon="save" :title="t.newVersion(newest)" :detail="t.newVersionAbout" :href="UPDATE" />
        <Row icon="plants" :title="t.sources" to="/sources" />
      </Group>
      <Group v-if="adult && home" :title="t.yourData">
        <div class="facts">
          <Fact :label="t.lastCopy" :value="home.copied ? first(when.ago(home.copied, now)) : t.noCopy" :open="!home.copied" />
          <Fact :label="t.photoRoom" :value="share.format(home.photos / 100)" />
        </div>
        <p v-if="home.photos >= 80">{{ t.photosFull }}</p>
        <Row icon="save" :title="many ? t.inFamily(t.downloadAll, openName) : t.downloadAll" :detail="packing ? progress : t.downloadAbout" :button="!packing" @click="pack"><Button v-if="packed" type="button" small @click.stop="saveFile">{{ t.saveFile }}</Button></Row>
        <p v-if="packWrong" role="alert">{{ packWrong }}</p>
      </Group>
      <Link class="part" :disabled="busy" @click="out">{{ t.signOut }}</Link>
      <p v-if="wrong || warned" role="alert">{{ wrong || t.leaveLoses(t.count.unfinished(unfinished())) }}</p>
    </div>
  </div>
</template>
