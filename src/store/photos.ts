// Photos on the phone: made small here, kept in the browser's own cache, sent when there is a network.
import { type Change, isGone, type Plant } from "../../shared/types.ts"
import { shrink } from "../photo.ts"
import { photosOf } from "./home.ts"
import { house, record, seen, unread, waiting } from "./house.ts"
import { ask, mine, open } from "./open.ts"
import { api } from "./session.ts"

interface Waiting { id: string; plant: string; at: number }
export const path = (id: string, small: boolean) => `/api/photo/${id}${small ? "?small" : ""}`
/** The bytes just made, for a browser that keeps nothing. */
const made = new Map<string, Blob>()
/** What an <img> can show, once for each photo. */
const shown = new Map<string, string>()
const cache = (family = open) => caches.open(mine("photos", family)).catch(() => null)

export const toSend = (family = open): Waiting[] => JSON.parse(localStorage.getItem(mine("photos", family)) ?? "[]") as Waiting[]
const setToSend = (all: Waiting[], family = open) => { localStorage.setItem(mine("photos", family), JSON.stringify(all)) }
const sent = (id: string, family = open) => { setToSend(toSend(family).filter((w) => w.id !== id), family) }

async function keep(at: string, blob: Blob): Promise<void> {
  await cache().then((c) => c?.put(at, new Response(blob, { headers: { "content-type": "image/jpeg" } }))).catch(() => { /* the phone is full: it stays in memory until it is sent */ })
}
/** Fails when the phone cannot say whether it has it. */
export async function bytes(id: string, small: boolean): Promise<Blob | undefined> {
  const at = path(id, small)
  return made.get(at) ?? (await (await caches.open(mine("photos"))).match(at))?.blob()
}

/** Makes both sizes and keeps them. They leave only once a plant has them: see `give`. */
export async function keepPhoto(file: Blob): Promise<string> {
  const id = crypto.randomUUID(), full = await shrink(file), small = await shrink(full, 240, 20_000)
  for (const [size, blob] of [[false, full], [true, small]] as const) { made.set(path(id, size), blob); await keep(path(id, size), blob) }
  return id
}
/** These photos now belong to a plant, and may leave. Returns what tells everyone, to be noted together with the plant itself. */
export function give(photos: { id: string; plant: string }[]): Change[] {
  const at = Date.now()
  if (photos.length) setToSend([...toSend(), ...photos.map((p) => ({ ...p, at }))])
  return photos.map(({ id, plant }) => ({ table: "answer", id, add: true, set: { plant, kind: "photo", at } }))
}
/** Takes one away from its plant, which shows the one before again. */
export function without(plant: string, id: string): Change[] {
  const before = photosOf(plant).find((a) => a.id !== id)
  return [{ table: "answer", id, set: { undone: 1 } }, ...(house.plant.get(plant)?.photo === id ? [{ table: "plant" as const, id: plant, set: { photo: before?.id ?? null } }] : [])]
}

/** False when the server does not know its plant. One that it will never take counts as gone: it does not hold up the others. */
async function send({ id, plant, at }: Waiting, small: Blob, full: Blob, family = open): Promise<boolean> {
  const form = new FormData()
  form.append("plant", plant); form.append("at", String(at)); form.append("small", small); form.append("full", full)
  try { await api("PUT", `photo/${id}`, form, family) } catch (e) {
    const { message } = e as Error
    if (message === "unknown") return false
    if (message !== "photo" && message !== "broken") throw e
  }
  return true
}
/** Whether this is a plant, and not what is left of one that is gone for good. */
export const stands = (plant?: Plant): boolean => plant !== undefined && !isGone(plant)
/** Photos whose plant the server did not know the last time. */
const doubted = new Set<string>()
/** Whether that plant may still get there. All that waited in the copy has just left, if it could be read; and between two exchanges another window may be adding one: only the second no counts. */
function mayCome({ id, plant }: Waiting): boolean {
  const first = !doubted.has(id), here = stands(house.plant.get(plant))
  doubted.add(id)
  // it is here and nothing waits: this phone believes in something that is no longer there, and asks for everything again
  if (here && !waiting.length) seen.rev = 0
  return first || here || unread
}
/** Sends what waits, one at a time. Without a network it stays for the next exchange. */
export async function sendPhotos(): Promise<void> {
  for (const photo of toSend()) {
    const { id, plant } = photo
    // taken away before it left
    if (house.answer.get(id)?.undone) { sent(id); await discard(id); continue }
    const both = await Promise.all([bytes(id, true), bytes(id, false)]).catch(() => null)
    if (!both) continue
    const [small, full] = both
    // the phone threw it away to make room: the plant goes back to the one before
    if (!small || !full) await record(without(plant, id))
    else if (!(await send(photo, small, full))) { if (mayCome(photo)) continue; await discard(id) }
    sent(id)
    made.delete(path(id, true)); made.delete(path(id, false))
  }
}
/** The same for a family that is not open. `undone`: it was taken away meanwhile; `known`: its copy has the plant, or something waits there. One the phone threw away, or whose plant only the phone knows, waits until that family is open. */
export async function sendPhotosOf(family: string, undone: (id: string) => Promise<boolean>, known: (plant: string) => Promise<boolean>): Promise<void> {
  const kept = toSend(family).length ? await cache(family) : null
  if (!kept) return
  for (const photo of toSend(family)) {
    const { id, plant } = photo, [small, full] = await Promise.all([true, false].map(async (size) => (await kept.match(path(id, size)))?.blob()))
    if (!small || !full) continue
    const off = await undone(id), there = !off && (await send(photo, small, full, family))
    if (!off && !there && (await known(plant))) continue
    if (!there) for (const size of [true, false]) await kept.delete(path(id, size))
    sent(id, family)
  }
}
/** A photo nobody uses any more. */
export async function discard(id: string): Promise<void> {
  const c = await cache()
  for (const at of [path(id, true), path(id, false)]) { made.delete(at); shown.delete(at); await c?.delete(at).catch(() => {}) }
}

/** From this phone, else from the server. Fails without a network. */
export async function photoOf(id: string, small: boolean): Promise<Blob | undefined> {
  const at = path(id, small), here = await bytes(id, small).catch(() => undefined)
  if (here) return here
  const r = await ask(at)
  if (!r.ok) return
  const blob = await r.blob()
  void keep(at, blob)
  return blob
}
/** The address of a photo that was shown before. */
export const photoNow = (id: string, small: boolean): string | undefined => shown.get(path(id, small))
/** The address of a photo for an <img>, or nothing while it cannot be had. */
export async function photoUrl(id: string, small: boolean): Promise<string | undefined> {
  const at = path(id, small), known = shown.get(at)
  if (known) return known
  const blob = await photoOf(id, small).catch(() => undefined)
  if (!blob) return
  const url = shown.get(at) ?? URL.createObjectURL(blob)
  shown.set(at, url)
  return url
}

export async function forgetPhotos(): Promise<void> {
  localStorage.removeItem(mine("photos"))
  for (const url of shown.values()) URL.revokeObjectURL(url)
  shown.clear(); made.clear()
  await caches.delete(mine("photos")).catch(() => {})
}
