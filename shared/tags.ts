// What a plant is, as far as its troubles and their cures go: its type, its genus, where it stands and what it does not bear.
import { outside } from "./base.ts"
import { careOf } from "./care.ts"
import type { Place, Plant } from "./types.ts"
import { carnivore } from "./water.ts"

/** Which plants something is for: one of `who`, all of `must`, none of `not`, as words with spaces between. */
export interface Where { who?: string; must?: string; not?: string }
export type Tags = ReadonlySet<string>
const words = new Map<string, string[]>()
export const list = (s: string): string[] => words.get(s) ?? words.set(s, s.split(" ")).get(s)!
export const fits = (tags: Tags, { who, must, not }: Where): boolean => (!who || list(who).some((w) => tags.has(w))) && (!must || list(must).every((w) => tags.has(w))) && !(not && list(not).some((w) => tags.has(w)))

const NAMED: Record<string, string> = { "Solanum lycopersicum": "tomato", "Solanum tuberosum": "potato", "Solanum melongena": "aubergine", "Capsicum annuum": "pepper", "Salvia rosmarinus": "rosemary" }
const KIN: Record<string, string> = { cucurbita: "cucurbit", cucumis: "cucurbit", citrullus: "cucurbit", brassica: "cabbage", eruca: "cabbage", raphanus: "cabbage", mammillaria: "cactus", opuntia: "cactus", kroenleinia: "cactus", schlumbergera: "cactus", rhipsalis: "cactus" }
/** `limy`: it minds lime; `little`: feed does it harm; `sunny`: it wants sun on its leaves. Each only where somebody wrote it. */
export function tagsOf(plant: Plant, place: Place | undefined, tz: string): Set<string> {
  const { type, lime, feed, light } = careOf(plant), species = plant.species ?? "", genus = species.split(" ")[0]!.toLowerCase(), ground = plant.pot === "ground" || plant.pot === "bed"
  const tags = [
    type, genus, NAMED[species], KIN[genus], type?.endsWith("veg") && "veg", outside(place) ? "out" : "in", ground ? "ground" : "pot", !ground && plant.pot !== "large" && "small", tz.startsWith("Europe/") && "europe",
    lime && "limy", (feed === "little" || carnivore(species)) && "little", (light === "sun" || light === "part") && "sunny",
  ]
  return new Set(tags.filter((t): t is string => !!t))
}
