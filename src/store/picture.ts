// The pictures of people. Which one somebody has is in their row; a photo is kept on this phone once it was shown.
import { computed } from "vue"
import { type Drawing, isDrawing } from "../../shared/drawings.ts"
import type { Member } from "../../shared/types.ts"
import { drop } from "./files.ts"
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
/** Until this phone shows it: an exchange that was already running may not have heard of it. */
async function arrived(picture: string | null): Promise<void> { for (let left = 2; left && ownPicture.value !== picture; left--) await exchange() }

/** The photos that these people no longer have leave the phone. */
export function forgetOld(is: Member[], was: (id: string) => Member | undefined): void {
  void drop(...is.flatMap((m) => { const old = was(m.id)?.picture; return old && old !== m.picture && !isDrawing(old) ? portrait(old) : [] }))
}
