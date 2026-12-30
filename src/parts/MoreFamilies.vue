<script setup lang="ts">
// One more family, and those in the bin: wherever one's families are, also when none is open.
import { useRouter } from "vue-router"
import { BIN } from "../../shared/types.ts"
import { binnedFamilies, nameOf, none, putBack } from "../store/families.ts"
import { now, when } from "../store/home.ts"
import { useSend } from "../store/send.ts"
import { first } from "../when.ts"
import { t } from "../words/index.ts"
import Button from "./Button.vue"
import Group from "./Group.vue"
import Link from "./Link.vue"
import Row from "./Row.vue"

const router = useRouter(), initial = (name: string) => [...name][0]?.toUpperCase()
let wanted = ""
const { wrong, busy, send } = useSend(() => putBack(wanted))
function back(family: string): void { wanted = family; void send() }
</script>

<template>
  <Button type="button" :second="!none" class="part" @click="router.push('/family/new')">{{ none ? t.families.create : t.families.add }}</Button>
  <Group v-if="binnedFamilies.length" :title="t.bin">
    <Row v-for="f in binnedFamilies" :key="f.id" :letter="initial(nameOf(f))" :title="nameOf(f)" :detail="first(t.goneIn(when.ahead(f.removed + BIN, now)))">
      <Link type="button" :disabled="busy" @click="back(f.id)">{{ t.putBack }}</Link>
    </Row>
    <p v-if="wrong" role="alert">{{ wrong }}</p>
  </Group>
</template>
