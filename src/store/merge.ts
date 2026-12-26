import type { Change, Table, Tables } from "../../shared/types.ts"

const BLANK = {
  member: {}, place: { faces: null, sun: null, rain: 0, removed: 0 }, plant: { type: null, place: null, photo: null, removed: 0 }, answer: { undone: 0 },
} satisfies { [T in Table]: Partial<Tables[T]> }

/** The row a creation makes on this phone, before the server has seen it. */
export function create(change: Change, me: string): Tables[Table] {
  return { ...BLANK[change.table], ...(change.table === "answer" ? { member: me } : {}), ...change.set, id: change.id, rev: 0 } as Tables[Table]
}

/** A row as it arrived, with what this phone still has to send on top. */
export function merge<T extends Table>(table: T, row: Tables[T], waiting: Change[]): Tables[T] {
  return waiting.reduce((r, c) => (c.table === table && c.id === row.id && !c.add ? { ...r, ...c.set } : r), row)
}
