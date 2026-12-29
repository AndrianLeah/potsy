import { type Change, isGone, type Plant, type Table, type Tables } from "../../shared/types.ts"

const BLANK = {
  home: {}, weather: {}, member: {}, place: { faces: null, sun: null, winter: null, rain: 0, soil: null, removed: 0 }, plant: { type: null, species: null, wild: null, place: null, near: null, photo: null, ask: null, still: null, amount: null, ended: null, removed: 0 }, answer: { undone: 0, note: null },
} satisfies { [T in Table]: Partial<Tables[T]> }

/** The row a creation makes on this phone, before the server has seen it. */
export function create(change: Change, me: string): Tables[Table] {
  return { ...BLANK[change.table], ...(change.table === "answer" ? { member: me } : {}), ...change.set, id: change.id, rev: 0 } as Tables[Table]
}

/** Only what differs: someone else may be changing the rest. */
export const changed = <T extends object>(before: T, now: Partial<T>): Partial<T> => Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== before[k as keyof T])) as Partial<T>

/** A row as it arrived, with what this phone still has to send on top; but nothing brings back a plant that is gone for good. */
export function merge<T extends Table>(table: T, row: Tables[T], waiting: Change[]): Tables[T] {
  if (table === "plant" && isGone(row as Plant)) return row
  return waiting.reduce((r, c) => (c.table === table && c.id === row.id && !c.add ? { ...r, ...c.set } : r), row)
}
