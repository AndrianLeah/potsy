// How a plant is watered: when, how, and with which water. Where each way comes from: docs/research/ways.md.
import { careOf, type Kind, LIMY } from "./care.ts"
import type { Plant } from "./types.ts"

/** From above until it runs out below, or the ways of those that would rot, or that drink otherwise. */
export type How = "pot" | "succulent" | "below" | "orchid" | "cup" | "bog" | "air" | "ground"
export interface Way {
  /** What the soil must be like first. */
  when: Kind | "bog" | "air" | "ground" | "rare"
  how: How
  /** From the tap, which has little lime; from this tap, but it leaves lime in the pot, to be rinsed out; the same for a plant that minds what stays there; better not, as the plant minds lime; not from this tap; only rain. Without it there is nothing to say: that nobody wrote it down does not make it fine. */
  which?: "soft" | "rinse" | "salt" | "lime" | "hard" | "rain"
  /** It minds fluoride, which hardness says nothing of, and a filter jug hardly takes out. */
  fluor?: true
  /** In summer it needs a lot. */
  much?: true
}

/** They live where the soil gives nothing: lime and feed kill them. */
const CARNIVORES = ["Dionaea", "Sarracenia", "Drosera", "Pinguicula", "Darlingtonia", "Cephalotus", "Heliamphora", "Utricularia", "Nepenthes", "Drosophyllum", "Byblis", "Roridula"]
export const carnivore = (species: string | null | undefined): boolean => CARNIVORES.includes(species?.split(" ")[0] ?? "")
/** Whole genera that are not watered like the others of their type, and one plant that is not like its genus. Kew's names. */
const OWN: Record<string, How> = {
  ...Object.fromEntries(CARNIVORES.slice(0, 8).map((g) => [g, "bog" as const])), Cyperus: "bog", Tillandsia: "air", "Tillandsia guatemalensis": "pot",
  Guzmania: "cup", Vriesea: "cup", Lutheria: "cup", Aechmea: "cup", Neoregelia: "cup", Billbergia: "cup", Nidularium: "cup", Streptocarpus: "below", Cyclamen: "below",
}

export function waterWay(plant: Pick<Plant, "type" | "species" | "wild" | "pot">, hardness: number | null): Way {
  const { kind, lime, salt, fluor, type, often } = careOf(plant), names = [plant.species ?? "", plant.species?.split(" ")[0] ?? ""], open = plant.pot === "ground"
  const own = names.filter((n) => Object.hasOwn(OWN, n)).map((n) => OWN[n]!)[0], planted = open || plant.pot === "bed"
  const how = own && !(own === "below" && planted) ? own : planted ? "ground" : type === "orchid" || type === "succulent" ? type : "pot"
  // with roots deep in the ground
  const deep = kind === "dry" || (kind === "normal" && (type === "tree" || type === "shrub" || (type === "bulb" && often === 365)))
  const limy = lime || how === "cup" || how === "air", burns = fluor && !planted, little = hardness !== null && hardness <= LIMY
  const which = carnivore(plant.species) ? "rain" : little ? (salt && !planted ? "salt" : burns ? undefined : "soft") : limy ? (hardness === null ? "lime" : "hard") : planted ? undefined : salt ? "salt" : hardness !== null ? "rinse" : undefined
  return {
    when: how === "bog" || how === "air" ? how : how !== "ground" ? kind : open && deep ? "rare" : kind === "dry" ? "dry" : "ground", how,
    ...(which && { which }), ...(burns && { fluor: true }), ...(how === "ground" && (type === "leafveg" || type === "fruitveg" || type === "rootveg") && { much: true }),
  }
}
