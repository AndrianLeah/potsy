// How a plant is watered: when, how, and with which water. Where each way comes from: docs/research/ways.md.
import { careOf, type Kind, LIMY } from "./care.ts"
import type { Plant } from "./types.ts"

/** From above until it runs out below, or the ways of those that would rot, or that drink otherwise. */
export type How = "pot" | "succulent" | "below" | "orchid" | "cup" | "bog" | "air" | "ground"
export interface Way {
  /** What the soil must be like first. */
  when: Kind | "bog" | "air" | "ground"
  how: How
  /** From the tap; from the tap, which has little lime; better not, as it minds lime; not from this tap; only rain. */
  which: "fine" | "soft" | "lime" | "hard" | "rain"
}

/** Whole genera that are not watered like the others of their type. */
const GENERA: Record<string, How> = {
  Streptocarpus: "below", Cyclamen: "below", Dionaea: "bog", Sarracenia: "bog", Drosera: "bog", Tillandsia: "air",
  Guzmania: "cup", Vriesea: "cup", Aechmea: "cup", Neoregelia: "cup", Billbergia: "cup", Nidularium: "cup",
}

export function waterWay(plant: Pick<Plant, "type" | "species" | "wild" | "pot">, hardness: number | null): Way {
  const { kind, soft, type } = careOf(plant), genus = plant.species?.split(" ")[0] ?? ""
  const how = Object.hasOwn(GENERA, genus) ? GENERA[genus]! : plant.pot === "ground" || plant.pot === "bed" ? "ground" : type === "orchid" || type === "succulent" ? type : "pot"
  return { when: how === "bog" || how === "air" || how === "ground" ? how : kind, how, which: how === "bog" ? "rain" : !soft ? "fine" : hardness === null ? "lime" : hardness > LIMY ? "hard" : "soft" }
}
