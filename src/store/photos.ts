// Photos on the phone: made small here, kept in the browser's own cache, sent when there is a network.
import { shrink } from "../photo.ts"
import { api } from "./session.ts"

interface Waiting { id: string; plant: string; at: number }
const KEPT = "photos", path = (id: string, small: boolean) => `/api/photo/${id}${small ? "?small" : ""}`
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
async function bytes(id: string, small: boolean): Promise<Blob | undefined> {
  const at = path(id, small)
  return made.get(at) ?? (await cache().then((c) => c?.match(at)))?.blob()
}

/** Makes both sizes and keeps them. They leave only once a plant has them: see `give`. */
export async function keepPhoto(file: Blob): Promise<string> {
  const id = crypto.randomUUID(), full = await shrink(file), small = await shrink(full.blob, 240, 20_000)
  for (const [size, { blob }] of [[false, full], [true, small]] as const) { made.set(path(id, size), blob); await keep(path(id, size), blob) }
  return id
}
/** This photo now belongs to a plant, and may leave. */
export function give(photos: { id: string; plant: string }[]): void {
  if (photos.length) setToSend([...toSend(), ...photos.map((p) => ({ ...p, at: Date.now() }))])
}

/** Sends what waits, one at a time. Without a network it stays for the next exchange. */
export async function sendPhotos(): Promise<void> {
  for (const { id, plant, at } of toSend()) {
    const [small, full] = await Promise.all([bytes(id, true), bytes(id, false)])
    // the phone threw it away to make room: nothing to send any more
    if (small && full) {
      const form = new FormData()
      form.append("plant", plant); form.append("at", String(at)); form.append("small", small); form.append("full", full)
      try { await api("PUT", `photo/${id}`, form) } catch (e) { if (!["photo", "broken"].includes((e as Error).message)) throw e }
    }
    setToSend(toSend().filter((w) => w.id !== id))
    made.delete(path(id, true)); made.delete(path(id, false))
  }
}

/** The address of a photo that was shown before. */
export const photoNow = (id: string, small: boolean): string | undefined => shown.get(path(id, small))
/** The address of a photo for an <img>, or nothing while it cannot be had. */
export async function photoUrl(id: string, small: boolean): Promise<string | undefined> {
  const at = path(id, small), known = shown.get(at)
  if (known) return known
  let blob = await bytes(id, small)
  if (!blob) {
    const r = await fetch(at).catch(() => null)
    if (!r?.ok) return
    blob = await r.blob()
    void keep(at, blob)
  }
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
