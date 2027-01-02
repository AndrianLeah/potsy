// What this phone has already shown of the warnings of Today, for the animations over it (src/storm): "seen today", and only here. What is done for everyone is an answer.
import { computed, ref, shallowRef } from "vue"
import { FULL, type Notice, pick } from "../../shared/notices.ts"
import { calm } from "../effects.ts"
import { now } from "./home.ts"
import { dark, notices } from "./notices.ts"
import { mine } from "./open.ts"
import { heard, unheard } from "./sync.ts"
import { today } from "./today.ts"

const KEY = mine("shown")
/** Days: the longest that one warning waits before it may be said again is 120. */
const KEPT = 130
/** The app was out of sight for so long that it is opened again. */
const AGAIN = 30 * 60_000

type Entry = [id: string, day: number]
function read(): Entry[] { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Entry[] } catch { return [] } }
const entries = shallowRef(read())
/** One was played since the app was opened: no more than that. */
const played = ref(false)
let hidden = 0
/** When it last came back in front: what somebody else did meanwhile is not known before the server has answered, or cannot. */
const back = ref(0)
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hidden = Date.now(); return }
  back.value = Date.now()
  if (hidden && back.value - hidden >= AGAIN) played.value = false
})
// said in another window, it is said here too
addEventListener("storage", (e) => { if (e.key === KEY) entries.value = read() })

/** One that fills the screen is seen for today, one that passes for good. */
export const seen = (n: Notice) => entries.value.some(([id, day]) => id === n.id && (!FULL.has(n.kind) || day === today.value))
const waiting = computed(() => notices.value.filter((n) => !seen(n) && (FULL.has(n.kind) || !calm())))
/** What to play now: the gravest of those not seen yet. */
export const due = computed(() => (played.value || Math.max(heard.value, unheard.value) < back.value ? undefined : pick(waiting.value, new Set(), dark.value)))

export function ok(n: Notice): void {
  // the day may have changed since it began: the same warning has the name of the new one now
  now.value = Date.now()
  const ids = new Set([n.id, ...notices.value.filter((m) => m.kind === n.kind && FULL.has(m.kind)).map((m) => m.id)])
  entries.value = [...read().filter(([id, day]) => !ids.has(id) && today.value - day < KEPT), ...[...ids].map((id): Entry => [id, today.value])]
  // where nothing can be kept, it is not shown twice in this opening
  try { localStorage.setItem(KEY, JSON.stringify(entries.value)) } catch { /* full, or refused */ }
}
/** It starts. Gives back the others that wait, whose rows light with it, or nothing when another window has played it in the meantime. */
export function show(n: Notice): Notice[] | undefined {
  entries.value = read()
  if (seen(n)) return undefined
  played.value = true
  const others = waiting.value.filter((m) => m.id !== n.id)
  if (!FULL.has(n.kind)) ok(n)
  return others
}
