<script setup lang="ts">
// While the server cannot be reached: what is done here is not lost, and when the others will see it.
import { DAY } from "../../shared/day.ts"
import { now, when } from "../store/home.ts"
import { saved } from "../store/keep.ts"
import { failing, limited, online } from "../store/sync.ts"
import { t } from "../words/index.ts"
import Row from "./Row.vue"
</script>

<template>
  <Row v-if="!online || failing" :data-warning="saved ? 'offline' : 'unsaved'" icon="offline" :title="!online ? t.offlineNow : limited ? t.limit(when.time(Math.ceil(now / DAY) * DAY)) : t.serverDown" :detail="!saved ? t.keepOpen : !online ? t.offlineGo : limited ? t.limitAbout : t.goesLater" />
</template>
