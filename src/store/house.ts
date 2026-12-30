// The whole home, in memory and on the phone. Every screen draws from here, never from the server.
import { shallowReactive } from "vue"
import { type Answer, type Change, type Exchange, type Home, isGone, type Member, type Place, type Plant, type Table, type Tables, type Weather } from "../../shared/types.ts"
import { type Kept, openKeep, packAnswers, readKeep, STORES, type Waiting, writeKeep } from "./keep.ts"
import { forgetLeft, hasLeft, lastLeft, noteLeft, onlyLeft } from "./left.ts"
import { create, merge } from "./merge.ts"
import { mine, remember } from "./open.ts"

export const house = {
  home: shallowReactive(new Map<string, Home>()), weather: shallowReactive(new Map<string, Weather>()),
  member: shallowReactive(new Map<string, Member>()), place: shallowReactive(new Map<string, Place>()),
  plant: shallowReactive(new Map<string, Plant>()), answer: shallowReactive(new Map<string, Answer>()),
}
const TABLES = Object.keys(house) as Table[]
const rowsOf = (t: Table) => house[t] as unknown as Map<string, Tables[Table]>

/** What the server has not taken yet, in the order it was done. */
export const waiting: Waiting[] = []
/** Places in that order: later than everything an earlier opening of the app left there. */
let start = Date.now(), n = 0
/** The copy could not be read: something may be waiting there. */
export let unread = false
/** The last exchange this phone has seen, and whose copy this is. */
export const seen = shallowReactive({ rev: 0, me: "" })
/** Answers lying one by one on the phone: enough of them, and they are put together. */
let single = 0

/** What waits in the copy; what has left goes from there. */
function waitingIn(kept: Kept): Waiting[] {
  const left = hasLeft(), gone = kept.waiting.map((w) => w.key).filter(left)
  if (gone.length) void writeKeep(["waiting"], (of) => { for (const key of gone) of("waiting").delete(key) }, () => { forgetLeft(gone) })
  return kept.waiting.filter((w) => !gone.includes(w.key))
}

/** Also outside the copy, for when it cannot be read: a phone that does not answer must not be taken for someone else's, and emptied. */
const OWNER = mine("owner")
export async function openHouse(): Promise<void> {
  start = Math.max(start, lastLeft() + 1)
  await openKeep()
  const kept = await readKeep()
  seen.me = kept ? kept.me : localStorage.getItem(OWNER) ?? ""
  if (!kept) { unread = true; return }
  for (const t of TABLES) for (const row of kept.rows[t]) rowsOf(t).set(row.id, row)
  onlyLeft(kept.waiting.map((w) => w.key))
  waiting.push(...waitingIn(kept)); single = kept.single
  // what the server said of those that had left was not written: it is asked for everything
  seen.rev = waiting.length < kept.waiting.length ? 0 : kept.rev
  start = Math.max(start, ...kept.waiting.map((w) => w.key[0] + 1))
}
/** Takes along what waits on the phone and not here: left by another window, or not read on opening. */
export async function gather(): Promise<void> {
  if (unread) await openKeep()
  const kept = await readKeep(), here = new Set(waiting.map((w) => String(w.key)))
  unread = !kept
  if (kept?.me !== seen.me) return
  waiting.push(...waitingIn(kept).filter(({ key }) => !here.has(String(key))))
  waiting.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1])
}

/** Another person, or nobody: nothing of the last one stays. */
export async function emptyHouse(me = ""): Promise<void> {
  for (const t of TABLES) house[t].clear()
  waiting.length = 0; seen.rev = 0; seen.me = me; single = 0
  localStorage.setItem(OWNER, me)
  await writeKeep(STORES, (of) => { for (const s of STORES) of(s).clear(); of("about").put(me, "me") })
}

/** Does it here and now: on the screen at once, on the phone when this settles. The server hears of it later. */
export async function record(changes: Change[]): Promise<void> {
  remember()
  const items = changes.map((change): Waiting => ({ key: [start, n++], change }))
  for (const c of changes) {
    const rows = rowsOf(c.table), old = rows.get(c.id)
    if (c.add ? !old : old) rows.set(c.id, c.add ? create(c, seen.me) : merge(c.table, old!, [c]))
  }
  waiting.push(...items)
  await writeKeep([...new Set(changes.map((c) => c.table)), "waiting"], (of) => {
    for (const { table, id } of changes) put(of, table, id)
    // written late, it may have left already
    for (const item of items) if (waiting.includes(item)) of("waiting").put(item.change, item.key)
  })
}
function put(of: (s: Table) => IDBObjectStore, t: Table, id: string): void { const row = rowsOf(t).get(id); if (row) of(t).put(row) }

/** Takes in what the server answered; `sent` are the changes it has dealt with. */
export function take(answer: Exchange, sent: Waiting[]): void {
  remember()
  const keys = sent.map((item) => item.key)
  for (const item of sent) waiting.splice(waiting.indexOf(item), 1)
  noteLeft(keys)
  const mine = waiting.map((w) => w.change)
  if (answer.fresh) {
    for (const t of TABLES) house[t].clear()
    // what was made here and has not left yet is not in the server's copy
    for (const c of mine) if (c.add) rowsOf(c.table).set(c.id, merge(c.table, create(c, seen.me), mine))
  }
  for (const t of TABLES) for (const row of answer.rows[t]) rowsOf(t).set(row.id, merge(t, row as never, mine))
  // a plant that is gone for good takes its answers along, also those given here meanwhile
  const lost = [...house.answer.values()].filter((a) => { const p = house.plant.get(a.plant); return p && isGone(p) })
  for (const { id } of lost) house.answer.delete(id)
  // something was refused: the next exchange starts over, so that this phone shows what is really there
  seen.rev = answer.refused.length ? 0 : answer.rev
  void writeKeep(STORES, (of) => {
    for (const key of keys) of("waiting").delete(key)
    if (answer.fresh) of("pack").clear()
    for (const t of TABLES) {
      if (answer.fresh) { of(t).clear(); for (const id of house[t].keys()) put(of, t, id) }
      else for (const { id } of answer.rows[t]) put(of, t, id)
    }
    // they may lie in a pack: what is left makes a new one
    if (lost.length) { of("pack").clear(); of("answer").clear(); of("pack").add([...house.answer.values()]) }
    of("about").put(seen.rev, "rev")
  }, () => { forgetLeft(keys) }).then(() => {
    single += answer.rows.answer.length
    if (single > 300) { single = 0; void packAnswers() }
  })
}
