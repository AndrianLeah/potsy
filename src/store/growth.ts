// The photos of a plant through time.
import type { Plant } from "../../shared/types.ts"
import { t } from "../words/index.ts"
import type { Done } from "./done.ts"
import { discard, give, keepPhoto, without } from "./photos.ts"
import { change } from "./sync.ts"

/** A new photo, which is now the one of the plant. Fails when it is no photo, or the phone is full. */
export async function shot(plant: Plant, file: Blob): Promise<Done> {
  const id = await keepPhoto(file), set = (photo: string | null) => ({ table: "plant" as const, id: plant.id, set: { photo } })
  return { key: `photo ${plant.id}`, icon: "pictures", text: t.done, is: [...give([{ id, plant: plant.id }]), set(id)], back: [{ table: "answer", id, set: { undone: 1 } }, set(plant.photo)] }
}
/** Gone for good: the server forgets it too. */
export async function takeAway(plant: string, id: string): Promise<void> {
  await change(...without(plant, id))
  await discard(id)
}
