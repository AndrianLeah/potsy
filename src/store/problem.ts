// The photos of a problem: as it was when it began, and as it is today. Each is an answer with the cause as its note, and never stands for the plant.
import type { Case } from "../../shared/trouble.ts"
import type { Answer, Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import type { Done } from "./done.ts"
import { photosOf } from "./home.ts"
import { give, keepPhoto } from "./photos.ts"
import { today } from "./today.ts"
import { casesOf, dayOf } from "./trouble.ts"

export interface Pair { then?: Answer; now?: Answer }
/** `then`: the first since it began. Of that same day also one of another cause, which it was first taken for; not one of a trouble that is there beside it. `now`: the last of today. */
export function photosOfCase(plant: string, is: Case): Pair {
  const began = dayOf(is.at), others = new Set<string>(casesOf(plant).filter((c) => c.cause !== is.cause).map((c) => c.cause))
  const mine = photosOf(plant).filter((a) => a.note && (a.note === is.cause ? dayOf(a.at) >= began : dayOf(a.at) === began && !others.has(a.note)))
  const then = mine.at(-1)
  return { then, now: mine.find((a) => a !== then && a.note === is.cause && dayOf(a.at) === today.value) }
}
/** A photo of it, from nearby. Fails when it is no photo, or the phone is full. */
export async function take(plant: Plant, is: Case, file: Blob): Promise<Done> {
  const id = await keepPhoto(file)
  return { key: `photo ${plant.id} ${is.cause}`, icon: "camera", text: t.done, is: give([{ id, plant: plant.id, note: is.cause }]), back: [{ table: "answer", id, set: { undone: 1 } }] }
}
/** Another one in place of that of today. */
export async function again(plant: Plant, is: Case, file: Blob): Promise<Done> {
  const { now } = photosOfCase(plant.id, is), done = await take(plant, is, file)
  return now ? { ...done, is: [{ table: "answer", id: now.id, set: { undone: 1 } }, ...done.is], back: [...done.back, { table: "answer", id: now.id, set: { undone: 0 } }] } : done
}
