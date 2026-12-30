<script setup lang="ts">
// Which family is open, for whoever is in more than one: above the title on a phone, in the bar where there is one at the top. A tap opens the list.
import { ref } from "vue"
import { many, openName } from "../store/families.ts"
import { wide } from "../wide.ts"
import { t } from "../words/index.ts"
import Families from "./Families.vue"
import Icon from "./Icon.vue"

defineProps<{ /** This one stands in the bar. */ bar?: boolean }>()
const asked = ref(false)
</script>

<template>
  <button v-if="many && bar === wide" type="button" :class="{ bar }" aria-haspopup="dialog" :aria-label="t.inFamily(t.families.yours, openName)" @click="asked = true"><span>{{ openName }}</span><Icon name="go" /></button>
  <Families v-if="asked" @close="asked = false" />
</template>

<style scoped>
/* as high as a finger needs, and yet right above the title, also when a long name takes two lines */
button { display: flex; align-items: center; gap: var(--space-4); min-width: 44px; max-width: 100%; min-height: 44px; margin: calc(-1 * var(--space-16)) 0 calc(-1 * var(--space-12)); padding-block: var(--space-12); color: var(--act); font: var(--strong); text-align: left; }
span { min-width: 0; overflow-wrap: anywhere; }
.icon { flex: none; width: 16px; height: 16px; }
.bar { flex: 0 1 auto; min-width: 44px; max-width: 208px; margin: 0 var(--space-8) 0 0; padding: 0; }
</style>
