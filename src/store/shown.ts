// What this phone has already shown of the warnings of Today, for the animations over it (src/storm): "seen today", and only here. What is done for everyone is an answer.
import { computed, ref, shallowRef } from "vue"
import { isoDay } from "../../shared/day.ts"
import { FULL, type Notice, pick } from "../../shared/notices.ts"
import { calm } from "../effects.ts"
import { now, sky } from "./home.ts"
import { dark, notices } from "./notices.ts"
import { mine } from "./open.ts"
import { asked } from "./sync.ts"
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
/** When it last came back in front: what somebody else did meanwhile is not known before the server has answered, or cannot. The question may leave a moment before this is noted. */
const back = ref(0), MOMENT = 1000
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { hidden = Date.now(); return }
  back.value = Date.now()
  if (hidden && back.value - hidden >= AGAIN) played.value = false
})
// said in another window, it is said here too
addEventListener("storage", (e) => { if (e.key === KEY) entries.value = read() })

/** One that fills the screen is seen for today, one that passes for good. What began the evening before and was closed after midnight is still that one until the morning; from then on it is of the next night. */
export const seen = (n: Notice): boolean => {
  if (!FULL.has(n.kind)) return entries.value.some(([id]) => id === n.id)
  const evening = sky.value.clock.hour(now.value) < 8 ? `${n.kind} ${isoDay(today.value - 1)}` : undefined
  return entries.value.some(([id, day]) => day === today.value && (id === n.id || id === evening))
}
const waiting = computed(() => notices.value.filter((n) => !seen(n) && (FULL.has(n.kind) || !calm())))
/** What to play now: the gravest of those not seen yet. */
export const due = computed(() => (played.value || asked.value < back.value - MOMENT ? undefined : pick(waiting.value, new Set(), dark.value)))

export function ok(n: Notice): void {
  // the day may have changed since it began
  now.value = Date.now()
  entries.value = [...read().filter(([id, day]) => id !== n.id && today.value - day < KEPT), [n.id, today.value]]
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
