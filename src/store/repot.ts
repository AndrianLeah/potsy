// The pot of each plant: whether it is still large enough, and what is noted of it.
import { mixOf } from "../../shared/jobs.ts"
import { potNote, type Repotting, repotting } from "../../shared/repot.ts"
import type { Plant } from "../../shared/types.ts"
import { inside } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { type Done, say } from "./done.ts"
import { answers, home, sky } from "./home.ts"
import { looks, today } from "./today.ts"

export const repotOf = (plant: Plant): Repotting | undefined =>
  plant.ended ? undefined : repotting(plant, answers.value.get(plant.id) ?? [], looks.value.get(plant.id)?.soil.past ?? [], home.value?.lat ?? null, sky.value.clock.day, today.value)

/** It is in this pot now: the answer keeps both sizes, and taking it back brings the old one back too. */
export function repotted(plant: Plant, pot: Plant["pot"]): Done {
  const [is, back] = say(plant.id, "repotted", potNote(plant.pot, pot)), same = pot === plant.pot
  return { key: `pot ${plant.id}`, icon: "pot", text: t.did.repotted, is: [is, ...(same ? [] : [{ table: "plant" as const, id: plant.id, set: { pot } }])], back: [back, ...(same ? [] : [{ table: "plant" as const, id: plant.id, set: { pot: plant.pot } }])] }
}
export function stillFits(plant: Plant): Done {
  const [is, back] = say(plant.id, "fits")
  return { key: `pot ${plant.id}`, icon: "pot", text: t.repot.fits, is: [is], back: [back] }
}
/** "Soil for acid-loving plants, orchid bark": in equal parts, where there are two. */
export const soilOf = (plant: Plant): string => mixOf(plant).map((m) => t.mixes[m]).reduce((a, b) => t.pair(a, inside(lang, b)))
