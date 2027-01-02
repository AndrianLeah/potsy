// The exchange with the server: after each change, on opening, when the network returns, and every minute while someone looks.
import { computed, ref, watch } from "vue"
import { AT_ONCE, type Change, type Exchange, isGone } from "../../shared/types.ts"
import { forgetAdding } from "./adding.ts"
import { drop, lookOver } from "./copies.ts"
import { photosOf, unknown } from "./home.ts"
import { emptyHouse, gather, house, record, seen, take, unread, waiting } from "./house.ts"
import { closeKeep, mend, saved, settle } from "./keep.ts"
import { before, copies, open, openFamily } from "./open.ts"
import { discard, forgetPhotos, photosKept, sendPhotos, toSend } from "./photos.ts"
import { forgetOld } from "./picture.ts"
import { api, refresh, session } from "./session.ts"
import { newAsks } from "./today.ts"
import { setLang } from "../words/index.ts"

/** Whether the server could be reached the last time, and whether it was reached but did not do its part. */
export const online = ref(navigator.onLine), failing = ref(false)
/** It answers again only when Cloudflare's day starts over. */
export const limited = ref(false)
/** When this phone last heard from the server since it was opened: what it knew before may be old. */
export const heard = ref(0)
/** When the last exchange began of which the answer is in, or will not come: what others did until then is known, as far as it can be. */
export const asked = ref(0)
/** Whether what is not on this phone is really not there: the server was asked since the app was opened, or cannot be. Someone may have added it a moment ago. */
export const sure = computed(() => seen.rev > 0 && (heard.value > 0 || !online.value || failing.value))

let running: Promise<void> | null = null, again = false
/** One at a time. Asked for meanwhile, it runs once more. It never fails: what could not go waits for the next. */
export function exchange(): Promise<void> {
  if (running) { again = true; return running }
  const began = Date.now()
  running = go(began).then(() => { online.value = navigator.onLine; failing.value = limited.value = false }, (e: Error) => { asked.value = began; online.value = e.message !== "offline"; failing.value = online.value && session.me !== null; limited.value = failing.value && e.message === "limit" })
    .finally(() => { running = null; if (again) { again = false; if (online.value) void exchange() } })
  return running
}
/** What was done here goes, and what the others did comes, until nothing is left. False when nobody is in, or somebody else came in meanwhile: then what waits goes on waiting. */
async function trade(): Promise<boolean> {
  if (!session.me) return false
  for (let more = true; more && session.me;) {
    await belongs()
    const me = seen.me, sent = waiting.slice(0, AT_ONCE)
    const answer = await api<Exchange>("POST", "sync", { since: seen.rev, changes: sent.map((s) => s.change) })
    if (seen.me !== me) return false
    // of a plant that is gone for good all of them, and those that someone took away
    const gone = [...answer.rows.plant.flatMap((p) => (isGone(p) ? [house.plant.get(p.id)?.photo ?? [], photosOf(p.id).map((a) => a.id)].flat() : [])), ...answer.rows.answer.flatMap((a) => (a.kind === "photo" && a.undone ? a.id : []))]
    forgetOld(answer.rows.member, (id) => house.member.get(id))
    take(answer, sent)
    for (const photo of gone) void discard(photo)
    more = answer.more || answer.refused.length > 0 || waiting.length > 0
  }
  return true
}
async function go(began: number): Promise<void> {
  void mend()
  if (!(await trade())) return
  heard.value = Date.now(); asked.value = began
  // the server takes no photo of a plant it does not know, and that one may wait in the copy: not read on opening, or left there by a window that was closed
  if (unread || toSend().length) { await gather(); if (waiting.length && !(await trade())) return }
  await sendPhotos()
  // now that this phone knows what the others know, it tells the server when each plant is due
  const asks = waiting.length ? [] : newAsks()
  if (asks.length) await record(asks)
  // that, or something done meanwhile, or a photo was gone and its plant has to say so
  if (waiting.length) again = true
  if (owed) void visit()
}

/** Something may still wait in the copy of a family that is not open. */
let owed = false, visiting: Promise<boolean> | null = null
/** Who is in and in which families, and what waits in those that are not open. Only once the server has said who that is: nothing leaves in the name of someone else. True when all of it has left. */
export function visit(all = false): Promise<boolean> {
  // the one on its way may leave out what other windows have open
  if (visiting && all) return visiting.then(() => visit(true))
  visiting ??= refresh().then(async (account) => {
    if (!account) await elsewhere()
    const clear = account !== undefined && (await lookOver(account, all))
    owed = !clear && copies().some((f) => f !== open)
    return clear
  }).finally(() => { visiting = null })
  return visiting
}
/** The server does not answer, and a message named a family that is in the bin, or of which this phone has nothing. Another of theirs opens, not an empty app or plants nobody looks after. One they opened themselves stays: they may have just joined it. */
async function elsewhere(): Promise<void> {
  await running
  const theirs = session.families.filter((f) => !f.removed).map((f) => f.id), binned = session.binned.includes(open), nothing = unknown.value && !unread
  const family = [before, ...copies(), ...theirs].find((f) => f !== open && theirs.includes(f))
  if (session.me && family && (binned || (nothing && (!theirs.includes(open) || before !== open)))) session.other = { family, path: "/", binned }
}
/** Settles once everything done here is on the phone or with the server. While it is only in memory it fails: loading again would lose it. */
async function safe(): Promise<void> {
  await settle()
  // an exchange that was already running goes without the last thing done: hence twice
  for (let left = 2; !((saved.value || !waiting.length) && (await photosKept())); left--) {
    if (!left) throw new Error("unsaved")
    await exchange()
  }
}
export async function changeFamily(family: string): Promise<void> { await safe(); await openFamily(family) }
export async function changeLang(to: string): Promise<void> { await safe(); setLang(to) }
// out of the open family, or never in it: its copy goes, and one of theirs opens. From the bin it may come back, and with it what waits here
watch(() => session.other, async (other) => { if (!other) return; closeKeep(); if (!other.binned) await drop(open); await openFamily(other.family, other.path) }, { flush: "sync" })

/** One thing the person did, or several that belong together. Settles when it is safe on this phone. */
export async function change(...changes: Change[]): Promise<void> {
  await record(changes)
  void exchange()
}

/** Whoever is signed in owns the copy. After a sign-out the server decided, it waits for the same person to come back. */
export async function belongs(): Promise<void> {
  if (session.me && session.me.id !== seen.me) await empty(session.me.id)
}
export async function empty(me = ""): Promise<void> {
  forgetAdding()
  await Promise.all([emptyHouse(me), forgetPhotos()])
}

/** One that begins now, or as soon as the one on its way is over: that one may be from before the phone slept, or still be failing, and the next must not wait for the minute. */
export const afresh = (): Promise<void> => (running ? running.then(exchange) : exchange())

export function keepInStep(): void {
  addEventListener("online", () => { void afresh() })
  addEventListener("offline", () => { online.value = false })
  setInterval(() => { if (!document.hidden) void exchange() }, 60_000)
}
