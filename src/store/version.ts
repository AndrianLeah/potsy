// Which Potsy this is, and whether a newer one is out: for adults, one of whom put it online.
import { computed, ref } from "vue"
import { newer, SITE } from "../../shared/version.ts"
import { home } from "./home.ts"
import { session } from "./session.ts"

export const MINE = __MINE__
/** Says what is new and how to update: kept there, where it can follow what changes at GitHub and Cloudflare. */
export const UPDATE = `${SITE}#update`

/** Compared here too: after an update the server needs a while to take it back. */
export const newest = computed(() => { const v = home.value?.newest; return v && session.me?.role === "adult" && newer(v, MINE) ? v : undefined })

const KEPT = "version"
/** The one this device has heard enough of. The next one is news again. */
const closed = ref(localStorage.getItem(KEPT))
export const news = computed(() => (newest.value === closed.value ? undefined : newest.value))
export function close(): void { closed.value = newest.value ?? null; if (closed.value) localStorage.setItem(KEPT, closed.value) }
