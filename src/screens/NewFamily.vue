<script setup lang="ts">
import { computed, ref } from "vue"
import Bar from "../parts/Bar.vue"
import Button from "../parts/Button.vue"
import Field from "../parts/Field.vue"
import Group from "../parts/Group.vue"
import Switch from "../parts/Switch.vue"
import { makeFamily, none } from "../store/families.ts"
import { home, members } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { session } from "../store/session.ts"
import { lang, t } from "../words/index.ts"

const id = crypto.randomUUID(), name = ref(""), first = ref(""), people = ref<string[]>([]), missing = ref<"name" | "first">()
/** Who comes with a link instead, said once: someone else set up their only phones, and would be left behind. */
const later = ref("")
/** With two of them the open one needs a name too: only an adult of it can give one. */
const nameless = computed(() => !none.value && home.value?.name === null && session.me?.role === "adult"), others = computed(() => (none.value ? [] : members.value).filter((m) => m.id !== session.me?.id))
const toggle = (who: string) => { people.value = people.value.includes(who) ? people.value.filter((p) => p !== who) : [...people.value, who] }
const { wrong, busy, send } = useSend(async () => {
  missing.value = !name.value.trim() ? "name" : nameless.value && !first.value.trim() ? "first" : undefined
  if (missing.value) throw new Error("name")
  later.value = ""
  await makeFamily(id, name.value, people.value, nameless.value ? first.value : undefined).catch((e: Error) => {
    if (e.message !== "by-link") throw e
    const { who } = e.cause as { who: string[] }
    later.value = new Intl.ListFormat(lang).format(others.value.filter((m) => who.includes(m.id)).map((m) => m.name))
    people.value = people.value.filter((p) => !who.includes(p))
  })
})
</script>

<template>
  <form class="page split" @submit.prevent="send">
    <div class="head">
      <Bar to="/family" />
      <h1>{{ t.families.another }}</h1>
      <p class="lead">{{ t.families.about }}</p>
    </div>
    <div class="half">
      <Field v-model="name" class="part" above :label="t.families.name" icon="home" :wrong="missing === 'name' ? wrong : ''" autocomplete="off" maxlength="40" @input="wrong = ''" />
      <Field v-if="nameless" v-model="first" above :label="t.families.now" icon="home" :wrong="missing === 'first' ? wrong : ''" autocomplete="off" maxlength="40" @input="wrong = ''" />
    </div>
    <div class="half">
      <Group v-if="others.length" :title="t.families.who">
        <div class="facts"><Switch v-for="m in others" :key="m.id" :label="m.name" :on="people.includes(m.id)" @click="toggle(m.id)" /></div>
        <p>{{ t.families.whoAbout }}</p>
      </Group>
      <Button class="part" :busy="busy">{{ t.families.create }}</Button>
      <p v-if="later || (wrong && !missing)" role="alert">{{ later ? t.families.byLink(later) : wrong }}</p>
    </div>
  </form>
</template>
