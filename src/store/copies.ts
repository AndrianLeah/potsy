// The copies on this phone of the families that are not open: what still waits in them leaves, and what is no longer one's own goes.
import type { Account, Answer, Change, Plant } from "../../shared/types.ts"
import { AT_ONCE } from "../../shared/types.ts"
import { within } from "./keep.ts"
import { forgetLeft, hasLeft, noteLeft } from "./left.ts"
import { copies, forgetCopy, mine, open } from "./open.ts"
import { sendPhotosOf, stands, toSend } from "./photos.ts"
import { api, session } from "./session.ts"

const got = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => { r.onsuccess = () => { done(r.result) }; r.onerror = () => { fail(r.error!) } })

/** How many things done there have not left. */
const waits = (db: IDBDatabase) => got(db.transaction("waiting").objectStore("waiting").count())

/** Nothing when there is none: looking does not make one. */
function openCopy(family: string): Promise<IDBDatabase | undefined> {
  return new Promise((done, fail) => {
    const asked = indexedDB.open(mine("potsy", family))
    let none = false
    asked.onupgradeneeded = () => { none = true; asked.transaction!.abort() }
    asked.onsuccess = () => { asked.result.onversionchange = () => { asked.result.close() }; done(asked.result) }
    asked.onerror = () => { if (none) done(undefined); else fail(asked.error!) }
  })
}

/** Whether something done in one that is not open has not reached the server yet. `unsure`: what to say when its copy cannot be read. */
export async function waitsIn(family: string, unsure = false): Promise<boolean> {
  if (toSend(family).length) return true
  const db = await within<IDBDatabase | null | undefined>(openCopy(family).catch(() => null), null)
  try { return db === null ? unsure : db !== undefined && (await waits(db)) > 0 } catch { return unsure } finally { db?.close() }
}

/** Takes everything of a family off this phone. */
export async function drop(family: string): Promise<void> {
  forgetCopy(family)
  for (const what of ["photos", "adding", "owner", "left", "shown"]) localStorage.removeItem(mine(what, family))
  await Promise.all([
    caches.delete(mine("photos", family)).catch(() => {}),
    within(new Promise<void>((done) => { const r = indexedDB.deleteDatabase(mine("potsy", family)); r.onsuccess = r.onerror = () => { done() } }), undefined),
  ])
}

async function sendChanges(db: IDBDatabase, family: string): Promise<void> {
  const t = db.transaction("waiting").objectStore("waiting"), [keys, changes] = await Promise.all([got(t.getAllKeys()), got(t.getAll() as IDBRequest<Change[]>)])
  const left = hasLeft(family)
  for (let i = 0; i < keys.length; i += AT_ONCE) {
    const these = keys.slice(i, i + AT_ONCE), some = changes.slice(i, i + AT_ONCE).filter((_, n) => !left(these[n]!))
    const { refused } = some.length ? await api<{ refused: string[] }>("POST", "changes", { changes: some }, family) : { refused: [] }
    noteLeft(these, family)
    const t = db.transaction(["waiting", "about"], "readwrite")
    for (const key of these) t.objectStore("waiting").delete(key)
    // something was refused, now or perhaps the time before: once open again, it asks for everything
    if (refused.length || some.length < these.length) t.objectStore("about").delete("rev")
    await new Promise<void>((done, fail) => { t.oncomplete = () => { done() }; t.onabort = () => { fail(t.error ?? new Error("other")) } })
    forgetLeft(these, family)
  }
}

/** Whether nothing waits there any more. What was done by someone else never goes: it would go in the name of whoever is in now. */
async function empty(family: string, me: string): Promise<boolean> {
  const db = await openCopy(family)
  if (!db) {
    // a phone that could never open one still has the photos, which are kept apart
    if (localStorage.getItem(mine("owner", family)) === me) await sendPhotosOf(family, async () => false, async () => false)
    await drop(family)
    return true
  }
  try {
    const owner = await got(db.transaction("about").objectStore("about").get("me") as IDBRequest<string | undefined>) ?? localStorage.getItem(mine("owner", family))
    if (owner !== me) { await drop(family); return true }
    await sendChanges(db, family)
    const row = <T>(table: string, id: string) => got(db.transaction(table).objectStore(table).get(id) as IDBRequest<T | undefined>)
    await sendPhotosOf(family, async (id) => Boolean((await row<Answer>("answer", id))?.undone), async (plant) => stands(await row<Plant>("plant", plant)) || (await waits(db)) > 0)
    return true
  } finally { db.close() }
}

/** For as long as a window has a family open, that window looks after its copy. */
function hold(): void {
  void navigator.locks?.request(mine("open"), { mode: "shared" }, () => new Promise<void>((free) => { addEventListener("pagehide", () => { free() }, { once: true }) })).catch(() => {})
}
hold()
addEventListener("pageshow", (e) => { if (e.persisted) hold() })
const unlessOpen = (family: string, work: () => Promise<boolean>): Promise<boolean> =>
  ("locks" in navigator ? navigator.locks.request(mine("open", family), { ifAvailable: true }, (lock) => (lock ? work() : true)) as Promise<boolean> : work())

/** Goes through those that are not open. Whether all of them are empty now. `all`: also those another window has open, before signing out. */
export async function lookOver({ id, families }: Account, all = false): Promise<boolean> {
  let done = true
  for (const family of copies().filter((f) => f !== open)) {
    // in the bin nothing is taken, and it may come back
    if (session.binned.includes(family)) continue
    const work = () => within(empty(family, id).catch(() => false), false, 60_000)
    if (families.some((f) => f.id === family)) done = (await (all ? work() : unlessOpen(family, work))) && done
    else await drop(family)
  }
  return done
}
/** Nobody is in any more: nothing of any stays. */
export async function dropOthers(): Promise<void> { for (const family of copies().filter((f) => f !== open)) await drop(family) }
