// The whole home, in memory and on the phone. Every screen draws from here, never from the server.
import { shallowReactive } from "vue"
import type { Answer, Change, Exchange, Member, Place, Plant, Table, Tables } from "../../shared/types.ts"
import { openKeep, packAnswers, readKeep, STORES, writeKeep } from "./keep.ts"
import { create, merge } from "./merge.ts"

export const house = {
  member: shallowReactive(new Map<string, Member>()), place: shallowReactive(new Map<string, Place>()),
  plant: shallowReactive(new Map<string, Plant>()), answer: shallowReactive(new Map<string, Answer>()),
}
const TABLES = Object.keys(house) as Table[]
const rowsOf = (t: Table) => house[t] as unknown as Map<string, Tables[Table]>

/** What the server has not taken yet, in the order it was done. The key is its place on the phone. */
export const waiting: { key?: number; change: Change }[] = []
/** The last exchange this phone has seen, and whose copy this is. */
export const seen = shallowReactive({ rev: 0, me: "" })
/** Answers lying one by one on the phone: enough of them, and they are put together. */
let single = 0
/** Settles when everything done so far is on the phone. */
let written: Promise<unknown> = Promise.resolve()
export const settled = () => written

export async function openHouse(): Promise<void> {
  await openKeep()
  const kept = await readKeep()
  for (const t of TABLES) for (const row of kept.rows[t]) rowsOf(t).set(row.id, row)
  waiting.push(...kept.waiting); seen.rev = kept.rev; seen.me = kept.me; single = kept.single
}

/** Another person, or nobody: nothing of the last one stays. */
export async function emptyHouse(me = ""): Promise<void> {
  for (const t of TABLES) house[t].clear()
  waiting.length = 0; seen.rev = 0; seen.me = me
  await (written = writeKeep([...STORES], (of) => { for (const s of STORES) of(s).clear(); of("about").put(me, "me") }))
  single = 0
}

/** Does it here and now: on the screen at once, on the phone when this settles. The server hears of it later. */
export async function record(changes: Change[]): Promise<void> {
  const items = changes.map((change) => ({ change }) as (typeof waiting)[number])
  for (const c of changes) {
    const rows = rowsOf(c.table), old = rows.get(c.id)
    if (c.add ? !old : old) rows.set(c.id, c.add ? create(c, seen.me) : { ...old!, ...c.set } as Tables[Table])
  }
  waiting.push(...items)
  await (written = writeKeep([...new Set(changes.map((c) => c.table)), "waiting"], (of) => {
    for (const { table, id } of changes) { const row = rowsOf(table).get(id); if (row) of(table).put(row) }
    for (const item of items) { const r = of("waiting").add(item.change); r.onsuccess = () => { item.key = r.result as number } }
  }))
}

/** Takes in what the server answered; `sent` are the changes it has dealt with. */
export function take(answer: Exchange, sent: (typeof waiting)[number][]): void {
  for (const item of sent) waiting.splice(waiting.indexOf(item), 1)
  const mine = waiting.map((w) => w.change)
  if (answer.fresh) {
    for (const t of TABLES) house[t].clear()
    // what was made here and has not left yet is not in the server's copy
    for (const c of mine) if (c.add) rowsOf(c.table).set(c.id, merge(c.table, create(c, seen.me), mine))
  }
  for (const t of TABLES) for (const row of answer.rows[t]) rowsOf(t).set(row.id, merge(t, row as never, mine))
  // something was refused: the next exchange starts over, so that this phone shows what is really there
  seen.rev = answer.refused.length ? 0 : answer.rev
  written = writeKeep([...STORES], (of) => {
    for (const { key } of sent) if (key !== undefined) of("waiting").delete(key)
    if (answer.fresh) of("pack").clear()
    for (const t of TABLES) {
      if (answer.fresh) { of(t).clear(); for (const row of house[t].values()) of(t).put(row) }
      else for (const row of answer.rows[t]) of(t).put(house[t].get(row.id))
    }
    of("about").put(seen.rev, "rev")
  })
  single += answer.rows.answer.length
  if (single > 300) { single = 0; written = written.then(packAnswers) }
}
