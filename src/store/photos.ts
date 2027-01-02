// Photos on the phone: made small here, kept as in files.ts, sent when there is a network.
import { type Change, isGone, type Plant } from "../../shared/types.ts"
import { shrink } from "../photo.ts"
import { growthOf } from "./home.ts"
import { house, record, seen, unread, waiting } from "./house.ts"
import { cache, drop, fetched, forgetFiles, inOtherWindow, kept, make, release, safe, urlNow, urlOf } from "./files.ts"
import { mine, open } from "./open.ts"
import { api } from "./session.ts"

interface Waiting { id: string; plant: string; at: number; /** The problem it is of: also here, for what tells everyone may be lost. */ note?: string }
export const path = (id: string, small: boolean) => `/api/photo/${id}${small ? "?small" : ""}`
/** Its two sizes. */
const both = (id: string): [string, string] => [path(id, true), path(id, false)]

export const toSend = (family = open): Waiting[] => JSON.parse(localStorage.getItem(mine("photos", family)) ?? "[]") as Waiting[]
const setToSend = (all: Waiting[], family = open) => { localStorage.setItem(mine("photos", family), JSON.stringify(all)) }
const sent = (id: string, family = open) => { setToSend(toSend(family).filter((w) => w.id !== id), family) }

/** Fails when the phone cannot say whether it has it. */
export const bytes = (id: string, small: boolean): Promise<Blob | undefined> => kept(path(id, small))

/** Makes both sizes and keeps them. They leave only once a plant has them: see `give`. */
export async function keepPhoto(file: Blob): Promise<string> {
  const id = crypto.randomUUID(), full = await shrink(file), small = await shrink(full, 240, 20_000)
  for (const [size, blob] of [[false, full], [true, small]] as const) await make(path(id, size), blob)
  return id
}
/** These photos now belong to a plant, and may leave. Returns what tells everyone, to be noted together with the plant itself. */
export function give(photos: { id: string; plant: string; /** The problem it is of: see problem.ts. */ note?: string }[]): Change[] {
  const at = Date.now()
  if (photos.length) setToSend([...toSend(), ...photos.map(({ id, plant, note }) => ({ id, plant, at, ...(note && { note }) }))])
  return photos.map(({ id, plant, note }) => ({ table: "answer", id, add: true, set: { plant, kind: "photo", at, ...(note && { note }) } }))
}
/** Takes one away from its plant, which shows the one before again. */
export function without(plant: string, id: string): Change[] {
  const before = growthOf(plant).find((a) => a.id !== id)
  return [{ table: "answer", id, set: { undone: 1 } }, ...(house.plant.get(plant)?.photo === id ? [{ table: "plant" as const, id: plant, set: { photo: before?.id ?? null } }] : [])]
}

/** False when the server does not know its plant. One that it will never take counts as gone: it does not hold up the others. */
async function send({ id, plant, at, note }: Waiting, small: Blob, full: Blob, family = open): Promise<boolean> {
  const form = new FormData()
  form.append("plant", plant); form.append("at", String(at)); form.append("small", small); form.append("full", full)
  if (note) form.append("note", note)
  try { await api("PUT", `photo/${id}`, form, family) } catch (e) {
    const { message } = e as Error
    if (message === "unknown") return false
    if (message !== "photo" && message !== "broken") throw e
  }
  return true
}
/** Whether this is a plant, and not what is left of one that is gone for good. */
export const stands = (plant?: Plant): boolean => plant !== undefined && !isGone(plant)
/** Photos whose plant the server did not know. */
const doubted = new Set<string>()
/** Sends what waits, one at a time, after everything else. Without a network it stays for the next exchange. */
export async function sendPhotos(): Promise<void> {
  for (const photo of toSend()) {
    // one more exchange has brought all that the server knows, and all that waited in the copy has left: if the plant is still not here, nobody has it. The first time another window may have been adding it
    const { id, plant } = photo, here = stands(house.plant.get(plant)), lost = doubted.has(id) && !here
    if (lost && unread) continue
    // or it was taken away before it left
    if (lost || house.answer.get(id)?.undone) { sent(id); await discard(id); continue }
    const sizes = await Promise.all(both(id).map(kept)).catch(() => null)
    if (!sizes) continue
    const [small, full] = sizes
    if ((!small || !full) && (await inOtherWindow(...both(id)))) continue
    // or that window has sent it meanwhile
    if (!toSend().some((w) => w.id === id)) continue
    // the phone threw it away to make room: the plant goes back to the one before
    if (!small || !full) await record(without(plant, id))
    else if (!(await send(photo, small, full))) {
      doubted.add(id)
      // the plant is here and nothing waits: this phone believes in something that is no longer there, and asks for everything again
      if (here && !waiting.length) seen.rev = 0
      continue
    }
    sent(id)
    release(...both(id))
  }
}
/** The same for a family that is not open. `undone`: it was taken away meanwhile; `known`: its copy has the plant, or something waits there. One the phone threw away, or whose plant only the phone knows, waits until that family is open. */
export async function sendPhotosOf(family: string, undone: (id: string) => Promise<boolean>, known: (plant: string) => Promise<boolean>): Promise<void> {
  const files = toSend(family).length ? await cache(family) : null
  if (!files) return
  for (const photo of toSend(family)) {
    const { id, plant } = photo, [small, full] = await Promise.all(both(id).map(async (at) => (await files.match(at))?.blob()))
    if (!small || !full) continue
    const off = await undone(id), there = !off && (await send(photo, small, full, family))
    if (!off && !there && (await known(plant))) continue
    if (!there) for (const at of both(id)) await files.delete(at)
    sent(id, family)
  }
}
/** Whether those that still have to leave are on the phone, and not only in memory. */
export const photosKept = (): Promise<boolean> => safe(...toSend().flatMap(({ id }) => both(id)))
/** A photo nobody uses any more. */
export const discard = (id: string): Promise<void> => drop(...both(id))

/** From this phone, else from the server. Fails without a network. */
export const photoOf = (id: string, small: boolean): Promise<Blob | undefined> => fetched(path(id, small))
/** The address of a photo that was shown before. */
export const photoNow = (id: string, small: boolean): string | undefined => urlNow(path(id, small))
/** The address of a photo for an <img>, or nothing while it cannot be had. */
export const photoUrl = (id: string, small: boolean): Promise<string | undefined> => urlOf(path(id, small))

export async function forgetPhotos(): Promise<void> {
  localStorage.removeItem(mine("photos"))
  await forgetFiles()
}
