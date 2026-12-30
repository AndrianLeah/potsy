// Pictures kept on the phone, each by its address on the server: in the browser's own cache, a cache for each family, and those just made or just shown in memory too.
import { ask, mine, open } from "./open.ts"

/** The bytes just made, for a browser that keeps nothing. */
const made = new Map<string, Blob>()
/** What an <img> can show, once for each picture. */
const shown = new Map<string, string>()
export const cache = (family = open) => caches.open(mine("photos", family)).catch(() => null)

/** Whether the phone could keep it: what it cannot, it asks for again. */
export async function keep(at: string, blob: Blob): Promise<boolean> {
  const c = await cache()
  return c ? c.put(at, new Response(blob, { headers: { "content-type": "image/jpeg" } })).then(() => true, () => false) : false
}
/** One made here, which the server has not got yet: it stays in memory too, until `release`. */
export async function make(at: string, blob: Blob): Promise<void> { made.set(at, blob); if (!(await keep(at, blob))) await hold(at) }
/** The server has them: what the cache could not keep is asked for again. */
export function release(...all: string[]): void { for (const at of all) { made.delete(at); held.get(at)?.(); held.delete(at) } }

/** Those that are only in the memory of this window. Another one that does not find them can tell that they are not lost, for as long as this one is there. */
const held = new Map<string, () => void>()
const hold = (at: string) => new Promise<void>((done) => {
  if (!("locks" in navigator)) { done(); return }
  navigator.locks.request(at, () => new Promise<void>((free) => { held.set(at, free); done() })).catch(() => { done() })
})
/** Whether any of these is in another window. */
export const inOtherWindow = async (...all: string[]): Promise<boolean> => "locks" in navigator && ((await navigator.locks.query()).held ?? []).some((l) => all.includes(l.name!))

/** Whether none of these is only in memory. */
export async function safe(...all: string[]): Promise<boolean> {
  const c = await cache()
  return (await Promise.all(all.filter((at) => made.has(at)).map((at) => c?.match(at).catch(() => undefined)))).every(Boolean)
}
/** Fails when the phone cannot say whether it has it. */
export const kept = async (at: string): Promise<Blob | undefined> => made.get(at) ?? (await (await caches.open(mine("photos"))).match(at))?.blob()
/** From this phone, else from the server. Fails without a network. */
export async function fetched(at: string): Promise<Blob | undefined> {
  const here = await kept(at).catch(() => undefined)
  if (here) return here
  const r = await ask(at)
  if (!r.ok) return
  const blob = await r.blob()
  void keep(at, blob)
  return blob
}

/** The address, for an <img>, of one that was shown before. */
export const urlNow = (at: string): string | undefined => shown.get(at)
/** On their way: many places of one screen may want the same. One that hangs is asked for anew after a while. */
const coming = new Map<string, Promise<string | undefined>>()
/** The address for an <img>, or nothing while it cannot be had. */
export async function urlOf(at: string): Promise<string | undefined> {
  const known = shown.get(at) ?? coming.get(at)
  if (known) return known
  const over = () => { if (coming.get(at) === one) coming.delete(at) }
  const one = fetched(at).then((blob) => { if (blob) shown.set(at, URL.createObjectURL(blob)); return shown.get(at) }, () => undefined).finally(over)
  coming.set(at, one); setTimeout(over, 5000)
  return one
}

/** One nobody uses any more. */
export async function drop(...all: string[]): Promise<void> {
  release(...all)
  for (const at of all) shown.delete(at)
  const c = await cache()
  for (const at of all) await c?.delete(at).catch(() => {})
}
export async function forgetFiles(): Promise<void> {
  for (const url of shown.values()) URL.revokeObjectURL(url)
  shown.clear(); release(...made.keys())
  await caches.delete(mine("photos")).catch(() => {})
}
