// The phone's own copy, in IndexedDB. Where a browser has none (a private window), the app works all the same while there is a network.
import type { Change, Tables } from "../../shared/types.ts"

const ROWS = ["member", "place", "plant", "answer"] as const
/** Answers are rows too, but there can be thousands: the old ones lie together in packs, and a row beside them counts more than the same one in a pack. */
export const STORES = [...ROWS, "pack", "waiting", "about"] as const
export type Store = (typeof STORES)[number]
let db: IDBDatabase | null = null

/** Some old iPhones never answer the first time: after three seconds the app goes on without. */
export async function openKeep(): Promise<void> {
  db = await Promise.race([
    new Promise<IDBDatabase | null>((done) => {
      try {
        const asked = indexedDB.open("potsy", 1)
        asked.onupgradeneeded = () => {
          for (const s of ROWS) asked.result.createObjectStore(s, { keyPath: "id" })
          asked.result.createObjectStore("pack", { autoIncrement: true })
          asked.result.createObjectStore("waiting", { autoIncrement: true })
          asked.result.createObjectStore("about")
        }
        asked.onsuccess = () => done(asked.result)
        asked.onerror = () => done(null)
      } catch { done(null) }
    }),
    new Promise<null>((done) => { setTimeout(done, 3000, null) }),
  ])
  // a newer version of the app, in another tab, needs the old one to let go
  if (db) db.onversionchange = () => { db?.close(); db = null }
}

export interface Kept { rows: { [T in keyof Tables]: Tables[T][] }; /** How many answers are not in a pack. */ single: number; waiting: { key: number; change: Change }[]; rev: number; me: string }
export async function readKeep(): Promise<Kept> {
  const empty: Kept = { rows: { member: [], place: [], plant: [], answer: [] }, single: 0, waiting: [], rev: 0, me: "" }
  if (!db) return empty
  const t = db.transaction([...STORES]), get = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error!) })
  try {
    const [member, place, plant, answer, packs, keys, changes, rev, me] = await Promise.all([
      ...[...ROWS, "pack"].map((s) => get(t.objectStore(s).getAll())), get(t.objectStore("waiting").getAllKeys()), get(t.objectStore("waiting").getAll()), get(t.objectStore("about").get("rev")), get(t.objectStore("about").get("me")),
    ]) as [Tables["member"][], Tables["place"][], Tables["plant"][], Tables["answer"][], Tables["answer"][][], number[], Change[], number | undefined, string | undefined]
    return { rows: { member, place, plant, answer: [...packs.flat(), ...answer] }, single: answer.length, waiting: changes.map((change, i) => ({ key: keys[i]!, change })), rev: rev ?? 0, me: me ?? "" }
  } catch { return empty }
}

/** All of it or nothing. Settles when it is on the phone, or when the phone has said no: then the copy in memory goes on. */
export function writeKeep(stores: Store[], work: (of: (s: Store) => IDBObjectStore) => void): Promise<void> {
  return new Promise((done) => {
    try {
      const t = db!.transaction(stores, "readwrite", { durability: "relaxed" })
      t.oncomplete = t.onabort = t.onerror = () => done()
      work((s) => t.objectStore(s))
      // at once: an app closed in the next moments, before the browser does it by itself, would lose what was just done
      t.commit?.()
    } catch { done() }
  })
}

/** Puts the single answers together: three years of them take half a second to read one by one, and 20 ms in packs. */
export function packAnswers(): Promise<void> {
  return new Promise((done) => {
    try {
      const t = db!.transaction(["answer", "pack"], "readwrite"), single = t.objectStore("answer").getAll()
      t.oncomplete = t.onabort = t.onerror = () => done()
      single.onsuccess = () => { t.objectStore("pack").add(single.result); t.objectStore("answer").clear(); t.commit?.() }
    } catch { done() }
  })
}
