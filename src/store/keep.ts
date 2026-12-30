// The phone's own copy, in IndexedDB. iPhones sometimes lose the connection to it, or do not answer: then the app goes on from memory, opens it again and writes what is missing.
import { ref } from "vue"
import type { Change, Tables } from "../../shared/types.ts"
import { mine, open } from "./open.ts"

const ROWS = ["home", "weather", "member", "place", "plant", "answer"] as const
/** Answers are rows too, but there can be thousands: the old ones lie together in packs, and a row beside them counts more than the same one in a pack. */
export const STORES = [...ROWS, "pack", "waiting", "about"] as const
export type Store = (typeof STORES)[number]
type Work = (of: (s: Store) => IDBObjectStore) => void
let db: IDBDatabase | null = null

/** Nothing here is waited for longer than this. */
export const within = <T>(what: Promise<T>, otherwise: T, ms = 3000): Promise<T> => Promise.race([what, new Promise<T>((done) => { setTimeout(done, ms, otherwise) })])
/** The family of this copy is no longer one of theirs: nothing more is written. */
let over = false
export function closeKeep(): void { over = true; db?.close(); db = null }

export async function openKeep(): Promise<void> {
  db?.close(); db = null
  if (over) return
  await within(new Promise<void>((done) => {
    try {
      const asked = indexedDB.open(mine("potsy"), 2)
      asked.onupgradeneeded = () => {
        const { result } = asked, how = (s: Store) => (s === "pack" ? { autoIncrement: true } : s === "waiting" || s === "about" ? {} : { keyPath: "id" })
        for (const s of STORES) if (!result.objectStoreNames.contains(s)) result.createObjectStore(s, how(s))
        // the rows of the new kinds went by unseen: the next exchange starts over, and what waits stays
        asked.transaction!.objectStore("about").delete("rev")
      }
      asked.onsuccess = () => {
        const opened = asked.result
        db?.close(); db = opened
        opened.onclose = () => { if (db === opened) db = null }
        // a newer version of the app, in another tab, needs the old one to let go
        opened.onversionchange = () => { opened.close(); opened.onclose?.(new Event("close")) }
        done()
      }
      asked.onerror = () => done()
    } catch { done() }
  }), undefined)
}

export interface Waiting { /** Its place in the order things were done. */ key: [number, number]; change: Change }
export interface Kept { rows: { [T in keyof Tables]: Tables[T][] }; /** How many answers are not in a pack. */ single: number; waiting: Waiting[]; rev: number; me: string }
/** What is on the phone, or nothing when it cannot be read: which is not the same as an empty phone. */
export async function readKeep(): Promise<Kept | null> {
  const read = async (): Promise<Kept> => {
    const t = db!.transaction([...STORES]), get = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error!) })
    const [home, weather, member, place, plant, answer, packs, keys, changes, rev, me] = await Promise.all([
      ...[...ROWS, "pack"].map((s) => get(t.objectStore(s).getAll())), get(t.objectStore("waiting").getAllKeys()), get(t.objectStore("waiting").getAll()), get(t.objectStore("about").get("rev")), get(t.objectStore("about").get("me")),
    ]) as [Tables["home"][], Tables["weather"][], Tables["member"][], Tables["place"][], Tables["plant"][], Tables["answer"][], Tables["answer"][][], Waiting["key"][], Change[], number | undefined, string | undefined]
    return { rows: { home, weather, member, place, plant, answer: [...packs.flat(), ...answer] }, single: answer.length, waiting: changes.map((change, i) => ({ key: keys[i]!, change })), rev: rev ?? 0, me: me ?? "" }
  }
  return within(read().catch(() => null), null)
}

/** All of it or nothing. */
const write = (stores: readonly Store[], work: Work): Promise<boolean> => within(new Promise<boolean>((done) => {
  try {
    const t = db!.transaction(stores, "readwrite", { durability: "relaxed" })
    t.oncomplete = () => done(true)
    t.onabort = t.onerror = () => done(false)
    work((s) => t.objectStore(s))
    // at once: an app closed in the next moments, before the browser does it by itself, would lose what was just done
    t.commit?.()
  } catch { done(false) }
}), false)

/** What has left and is in the copy all the same, because nothing could be written: once more it would undo what came after. Noted apart, for the next opening. */
const LEFT = "left"
export const leftIn = (family = open): Set<string> => new Set(JSON.parse(localStorage.getItem(mine(LEFT, family)) ?? "[]") as string[])
export function noteLeft(keys: Set<string>, family = open): void {
  try { if (keys.size) localStorage.setItem(mine(LEFT, family), JSON.stringify([...keys])); else localStorage.removeItem(mine(LEFT, family)) } catch { /* no room for this either */ }
}

/** What could not be written, in order. Doing one of these twice does no harm: each writes what is in memory at that moment. */
const missed: Work[] = []
/** Whether everything done here is on the phone. */
export const saved = ref(true)
/** On their way. */
const writing = new Set<Promise<boolean>>()
export async function writeKeep(stores: readonly Store[], work: Work): Promise<void> {
  if (!missed.length) {
    const one = write(stores, work), done = (writing.add(one), await one)
    writing.delete(one)
    if (done) return
  }
  missed.push(work); saved.value = false
  void mend()
}
let mending: Promise<void> | null = null
/** Opens the copy again and writes what is missing. Until it works, every exchange tries once more. */
export function mend(): Promise<void> {
  if (!missed.length) return mending ?? Promise.resolve()
  return mending ??= (async () => {
    for (let done = true; done && missed.length;) {
      await openKeep()
      const works = [...missed]
      done = await write(STORES, (of) => { for (const work of works) work(of) })
      if (done) { missed.splice(0, works.length); saved.value = !missed.length }
    }
    mending = null
  })()
}
/** Waits for what is on its way: from then on `saved` says how things stand. */
export async function settle(): Promise<void> { await Promise.all(writing); await mend() }

/** Puts the single answers together: three years of them take half a second to read one by one, and 20 ms in packs. */
export async function packAnswers(): Promise<void> {
  try {
    const t = db!.transaction(["answer", "pack"], "readwrite"), single = t.objectStore("answer").getAll()
    single.onsuccess = () => { t.objectStore("pack").add(single.result); t.objectStore("answer").clear(); t.commit?.() }
  } catch { /* they stay as they are */ }
}
