// The pictures of people. Which one somebody has is in their row; a photo is kept on this phone once it was shown.
import { computed, shallowRef } from "vue"
import { type Drawing, isDrawing } from "../../shared/drawings.ts"
import type { Member } from "../../shared/types.ts"
import { cut, shrink } from "../photo.ts"
import { drop, keep } from "./files.ts"
import { house } from "./house.ts"
import { api, session } from "./session.ts"
import { exchange } from "./sync.ts"

export const portrait = (id: string): string => `/api/portrait/${id}`
export const ownPicture = computed(() => house.member.get(session.me?.id ?? "")?.picture ?? null)
/** One of the drawings, or none for the letter. */
export async function choose(picture: Drawing | null): Promise<void> {
  await api("PUT", "picture", { picture })
  await arrived(picture)
}
/** The photo that is being made into one's picture: upright, with dots enough to be enlarged, and only in memory. */
export const taking = shallowRef<Blob>()
export async function take(file: Blob): Promise<void> { taking.value = await shrink(file, 2048, 2_000_000) }
/** This square of it becomes the picture. */
export async function use(piece: { x: number; y: number; side: number }): Promise<void> {
  const id = crypto.randomUUID(), photo = await cut(taking.value!, piece), form = new FormData()
  form.append("photo", photo)
  await api("PUT", `portrait/${id}`, form)
  await keep(portrait(id), photo)
  await arrived(id)
}
/** Until this phone shows it: an exchange that was already running may not have heard of it. */
async function arrived(picture: string | null): Promise<void> { for (let left = 2; left && ownPicture.value !== picture; left--) await exchange() }

/** The photos that these people no longer have leave the phone. */
export function forgetOld(is: Member[], was: (id: string) => Member | undefined): void {
  void drop(...is.flatMap((m) => { const old = was(m.id)?.picture; return old && old !== m.picture && !isDrawing(old) ? portrait(old) : [] }))
}
