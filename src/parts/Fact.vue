<script setup lang="ts">
import Avatar from "./Avatar.vue"
import Icon from "./Icon.vue"

defineProps<{ label: string; value: string; /** Whose doing it is: their picture stands before the value. */ who?: { name: string; picture?: string | null }; /** Still to do or to say: the value is quieter. */ open?: boolean; /** A tap changes it. */ go?: boolean }>()
</script>

<template>
  <component :is="go ? 'button' : 'div'" :type="go ? 'button' : undefined" class="fact"><span>{{ label }}</span><b :class="{ open }"><Avatar v-if="who" :name="who.name" :picture="who.picture" size="small" />{{ value }}<Icon v-if="go" name="go" class="end" /></b></component>
</template>

<style scoped>
.fact { display: flex; align-items: center; justify-content: space-between; gap: var(--space-12); width: 100%; min-height: 36px; padding: var(--space-8) 0; font: var(--body); color: var(--ink2); text-align: left; }
/* a long word breaks sooner than it pushes the value out */
span { min-width: 0; overflow-wrap: anywhere; }
b { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: var(--space-8); max-width: 62%; font: var(--body); color: var(--ink); text-align: right; overflow-wrap: anywhere; }
button.fact { min-height: 52px; }
.open { color: var(--ink2); }
b .icon { margin-right: calc(-1 * var(--space-8)); color: var(--ink2); }
/* on a page of a plant or a place: what it is, and below it how it is */
@media (min-width: 720px) and (min-height: 500px) {
  .full :is(.half, .line, section) > .facts > .fact { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 0; padding: 0; font: var(--small); }
  .full :is(.half, .line, section) > .facts > .fact b { max-width: 100%; font: var(--name); text-align: left; }
}
</style>
