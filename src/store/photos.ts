// Photos on the phone: made small here, kept in the browser's own cache, sent when there is a network.
import type { Change } from "../../shared/types.ts"
import { shrink } from "../photo.ts"
import { photosOf } from "./home.ts"
import { house, record } from "./house.ts"
import { api } from "./session.ts"

interface Waiting { id: string; plant: string; at: number }
const KEPT = "photos"
export const path = (id: string, small: boolean) => `/api/photo/${id}${small ? "?small" : ""}`
/** The bytes just made, for a browser that keeps nothing. */
const made = new Map<string, Blob>()
/** What an <img> can show, once for each photo. */
const shown = new Map<string, string>()
const cache = () => caches.open("photos").catch(() => null)

export const toSend = (): Waiting[] => JSON.parse(localStorage.getItem(KEPT) ?? "[]") as Waiting[]
const setToSend = (all: Waiting[]) => { localStorage.setItem(KEPT, JSON.stringify(all)) }

async function keep(at: string, blob: Blob): Promise<void> {
  await cache().then((c) => c?.put(at, new Response(blob, { headers: { "content-type": "image/jpeg" } }))).catch(() => { /* the phone is full: it stays in memory until it is sent */ })
}
/** Fails when the phone cannot say whether it has it. */
export async function bytes(id: string, small: boolean): Promise<Blob | undefined> {
  const at = path(id, small)
  return made.get(at) ?? (await (await caches.open("photos")).match(at))?.blob()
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

/** Sends what waits, one at a time. Without a network it stays for the next exchange. */
export async function sendPhotos(): Promise<void> {
  for (const { id, plant, at } of toSend()) {
    // taken away before it left
    if (house.answer.get(id)?.undone) { setToSend(toSend().filter((w) => w.id !== id)); await discard(id); continue }
    const both = await Promise.all([bytes(id, true), bytes(id, false)]).catch(() => null)
    if (!both) continue
    const [small, full] = both
    if (small && full) {
      const form = new FormData()
      form.append("plant", plant); form.append("at", String(at)); form.append("small", small); form.append("full", full)
      try { await api("PUT", `photo/${id}`, form) } catch (e) { if (!["photo", "broken"].includes((e as Error).message)) throw e }
    // the phone threw it away to make room: the plant goes back to the one before
    } else await record(without(plant, id))
    setToSend(toSend().filter((w) => w.id !== id))
    made.delete(path(id, true)); made.delete(path(id, false))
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
  const r = await fetch(at).catch(() => { throw new Error("offline") })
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
  localStorage.removeItem(KEPT)
  for (const url of shown.values()) URL.revokeObjectURL(url)
  shown.clear(); made.clear()
  await caches.delete("photos").catch(() => {})
}
