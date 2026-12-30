<script setup lang="ts">
// Signed in, and no family open: the last one is in the bin. An adult of it can take it back.
import { watch } from "vue"
import MoreFamilies from "../parts/MoreFamilies.vue"
import Pot from "../parts/Pot.vue"
import SignOut from "../parts/SignOut.vue"
import { refresh } from "../store/session.ts"
import { heard } from "../store/sync.ts"
import { t } from "../words/index.ts"

// the family of before answers again: someone took it back
watch(heard, () => { void refresh() })
</script>

<template>
  <div class="page">
    <div class="half">
      <Pot :step="0" />
      <h1>{{ t.families.none }}</h1>
      <p class="lead">{{ t.families.noneAbout }}</p>
    </div>
    <div class="half">
      <MoreFamilies />
      <SignOut />
    </div>
  </div>
</template>
