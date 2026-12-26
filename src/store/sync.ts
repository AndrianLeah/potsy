// The exchange with the server: after each change, on opening, when the network returns, and every minute while someone looks.
import { ref } from "vue"
import { AT_ONCE, type Change, type Exchange } from "../../shared/types.ts"
import { emptyHouse, record, seen, settled, take, waiting } from "./house.ts"
import { forgetAdding } from "./adding.ts"
import { forgetPhotos, sendPhotos, toSend } from "./photos.ts"
import { api, leave, session } from "./session.ts"

/** Whether the server answered the last time. */
export const online = ref(navigator.onLine)

let running: Promise<void> | null = null, again = false
/** One at a time. Asked for meanwhile, it runs once more. It never fails: what could not go waits for the next. */
export function exchange(): Promise<void> {
  if (running) { again = true; return running }
  running = go().then(() => { online.value = navigator.onLine }, (e: Error) => { if (e.message === "offline") online.value = false })
    .finally(() => { running = null; if (again) { again = false; if (online.value) void exchange() } })
  return running
}
async function go(): Promise<void> {
  for (let more = true; more && session.me;) {
    await belongs()
    await settled()
    const me = seen.me, sent = waiting.slice(0, AT_ONCE)
    const answer = await api<Exchange>("POST", "sync", { since: seen.rev, changes: sent.map((s) => s.change) })
    if (seen.me !== me) return
    take(answer, sent)
    more = answer.more || answer.refused.length > 0 || waiting.length > 0
  }
  await sendPhotos()
}

/** One thing the person did, or several that belong together. Settles when it is safe on this phone. */
export async function change(...changes: Change[]): Promise<void> {
  await record(changes)
  void exchange()
}

/** Whoever is signed in owns the copy. After a sign-out the server decided, it waits for the same person to come back. */
export async function belongs(): Promise<void> {
  if (session.me && session.me.id !== seen.me) await empty(session.me.id)
}
async function empty(me = ""): Promise<void> {
  forgetAdding()
  await Promise.all([emptyHouse(me), forgetPhotos()])
}

/** Signs out once everything has left this phone, and leaves nothing on it. */
export async function signOut(): Promise<void> {
  await exchange()
  // one was already running, without the last thing done
  const left = () => waiting.length + toSend().length
  if (left()) await exchange()
  if (left()) throw new Error(online.value ? "other" : "offline")
  await leave()
  await empty()
}

export function keepInStep(): void {
  addEventListener("online", () => { void exchange() })
  addEventListener("offline", () => { online.value = false })
  setInterval(() => { if (!document.hidden) void exchange() }, 60_000)
}
