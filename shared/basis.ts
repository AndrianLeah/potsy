// On whose word each value of a plant's page rests.
import { careOf, speakers } from "./care.ts"
import { COMMON, FAMILIES, KINDRED } from "./common.ts"
import type { Plant } from "./types.ts"

/** What the page tells, and the values of sources.tsv that it is made of. */
export const VALUES = { kind: ["kind"], which: ["lime", "salt", "fluor"], feed: ["feed", "food", "often"], light: ["light"], shelter: ["shelter"], pets: ["pets"] } as const
export type What = keyof typeof VALUES
export interface Basis { what: What; of: readonly string[]; /** The pages that say so. */ from: string[]; /** They do not agree: the careful one stands. */ apart?: true; /** At least in part our own estimate. */ ours?: true }

/** How wet and light it is where a plant grows wild, and in which climate. */
const WILD = "https://doi.org/10.3897/VCS.98324", KEW = "https://powo.science.kew.org/about-wcvp"

export const inLines = (text: string): Map<string, string[]> => new Map(text.split("\n").map((line) => { const at = line.lastIndexOf("\t"); return [line.slice(0, at), line.slice(at + 1).split(" ")] }))

const said = { ...COMMON, ...FAMILIES, ...KINDRED } as Record<string, { apart?: readonly string[] }>
export function basisOf(plant: Pick<Plant, "species" | "type" | "wild">, lines: ReadonlyMap<string, string[]>): Basis[] {
  const care = careOf(plant), known = { kind: true, which: care.lime || care.salt || care.fluor, feed: care.feed !== null, light: care.light !== null, shelter: true, pets: care.pets !== null }
  return (Object.keys(VALUES) as What[]).filter((what) => known[what] && (plant.species || plant.type)).map((what): Basis => {
    const of: readonly string[] = VALUES[what], from = new Set<string>()
    let apart = false, usual = false
    for (const value of of) {
      const { names, wild } = speakers(plant, value), who = names.find((n) => lines.has(`${n}\t${value}`))
      if (wild) from.add(wild === "climate" ? KEW : WILD)
      for (const page of who ? lines.get(`${who}\t${value}`)! : []) from.add(page)
      if (who && said[who]?.apart?.includes(value)) apart = true
      // that it minds nothing in the water needs nobody's word, nor does what a plant is fed with that takes little
      if (!who && !wild && what !== "which" && (what !== "feed" || Array.isArray(care.feed))) usual = true
    }
    const ours = from.delete("ours") || usual || !from.size
    return { what, of, from: [...from], ...(apart && { apart }), ...(ours && { ours }) }
  })
}
