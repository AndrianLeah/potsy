// What there is to do for a plant through the year. Where each value comes from: catalogue/sources.tsv; the rules: docs/research/year.md.
import { careOf, season } from "./care.ts"
import type { Species } from "./common.ts"
import type { Plant } from "./types.ts"
import { carnivore } from "./water.ts"

/** How it is pruned: the tips pinched, a light trim, long shoots shortened, dry stems cut at the base, faded flowers taken off, dead or crossing branches taken out, or shortened without the stalks that flower again. */
export const CUTS = ["tips", "trim", "back", "base", "spent", "thin", "spurs"] as const
/** How there is one more: from the tip of a stem, a leaf, a clump taken apart, the small ones at its foot, those on its runners, or a woody branch. */
export const WAYS = ["stem", "leaf", "divide", "pups", "runners", "wood"] as const
/** What it grows in: for houseplants, for all the others, for succulents, bark for orchids, for plants of acid soil, for carnivorous ones. */
export const MIXES = ["house", "plain", "cactus", "bark", "acid", "bog"] as const
export type Cut = (typeof CUTS)[number]
export type Way = (typeof WAYS)[number]
export type Mix = (typeof MIXES)[number]
interface Jobs { /** Years in one pot. */ repot?: number; mix?: readonly Mix[]; /** From this month to that one, in the northern half of the world. */ prune?: readonly (readonly [number, number, Cut])[]; grow?: readonly [number, number, Way]; /** Smooth leaves on which the dust stays. */ wipe?: true; /** Its sap can irritate the skin. */ gloves?: true }

export const JOBS: { readonly [S in Species]?: Jobs } = {
  "Aloe vera": { mix: ["cactus"], grow: [3, 6, "pups"], gloves: true },
  "Anthurium andraeanum": { repot: 3, mix: ["acid", "bark"], grow: [3, 8, "divide"], wipe: true, gloves: true },
  "Aspidistra elatior": { grow: [3, 5, "divide"], wipe: true },
  "Asplenium nidus": { repot: 3, mix: ["acid"] },
  "Begonia maculata": { grow: [4, 4, "stem"], gloves: true },
  "Goeppertia makoyana": { grow: [5, 5, "divide"], wipe: true },
  "Goeppertia ornata": { repot: 3, grow: [3, 5, "divide"], wipe: true },
  "Stromanthe thalia": { repot: 3, grow: [3, 5, "divide"] },
  "Ceropegia woodii": { mix: ["cactus"], grow: [6, 6, "stem"] },
  "Chamaedorea elegans": { repot: 2 },
  "Chlorophytum comosum": { grow: [3, 9, "runners"] },
  "Cissus alata": { grow: [6, 8, "stem"] },
  "Clivia miniata": { repot: 4, wipe: true },
  "Codiaeum variegatum": { repot: 3, mix: ["acid"], prune: [[3, 5, "back"]], grow: [6, 6, "stem"], wipe: true, gloves: true },
  "Coffea arabica": { repot: 3 },
  "Crassula ovata": { mix: ["cactus"], grow: [3, 5, "leaf"] },
  "Curio rowleyanus": { mix: ["cactus"] },
  "Dieffenbachia seguine": { wipe: true },
  "Dionaea muscipula": { mix: ["bog"] },
  "Dracaena fragrans": { wipe: true },
  "Dracaena trifasciata": { mix: ["cactus"], grow: [3, 5, "divide"], wipe: true, gloves: true },
  "Echeveria elegans": { mix: ["cactus"] },
  "Epipremnum aureum": { prune: [[3, 5, "tips"]], grow: [3, 8, "stem"], wipe: true, gloves: true },
  "Euphorbia pulcherrima": { prune: [[6, 8, "tips"]], grow: [6, 6, "stem"], gloves: true },
  "Fatsia japonica": { prune: [[3, 5, "back"]], grow: [7, 9, "stem"], wipe: true },
  "Ficus benjamina": { repot: 2, prune: [[11, 2, "back"]], grow: [3, 8, "stem"], gloves: true },
  "Ficus elastica": { repot: 2, wipe: true },
  "Ficus lyrata": { repot: 2, grow: [3, 8, "stem"], wipe: true, gloves: true },
  "Ficus microcarpa": { repot: 2, prune: [[8, 10, "back"]], grow: [3, 8, "stem"], gloves: true },
  "Fittonia albivenis": { repot: 3, grow: [3, 8, "stem"] },
  "Guzmania lingulata": { mix: ["bark"] },
  "Haworthiopsis attenuata": { mix: ["cactus"] },
  "Heptapleurum arboricola": { wipe: true },
  "Hoya carnosa": { mix: ["house", "bark"], prune: [[3, 4, "spurs"]] },
  "Kalanchoe blossfeldiana": { mix: ["cactus"] },
  "Monstera deliciosa": { repot: 3, mix: ["bark", "acid"], prune: [[3, 5, "back"]], wipe: true, gloves: true },
  "Monstera adansonii": { repot: 3, mix: ["bark", "acid"], prune: [[3, 5, "back"]], wipe: true, gloves: true },
  "Adiantum raddianum": { grow: [3, 4, "divide"] },
  "Phalaenopsis": { repot: 2, mix: ["bark"], wipe: true },
  "Philodendron hederaceum": { mix: ["bark", "acid"], prune: [[3, 5, "back"]], wipe: true, gloves: true },
  "Pilea peperomioides": { repot: 2, prune: [[3, 8, "back"]], grow: [3, 8, "pups"] },
  "Rhipsalis baccifera": { mix: ["cactus"], grow: [3, 8, "stem"] },
  "Streptocarpus ionanthus": { repot: 3, grow: [3, 5, "leaf"] },
  "Schlumbergera truncata": { repot: 3, mix: ["cactus"] },
  "Spathiphyllum wallisii": { wipe: true },
  "Strelitzia reginae": { grow: [3, 4, "divide"], wipe: true },
  "Syngonium podophyllum": { repot: 3, grow: [6, 8, "stem"], wipe: true, gloves: true },
  "Tradescantia zebrina": { prune: [[3, 5, "back"]], grow: [3, 8, "stem"], gloves: true },
  "Yucca gigantea": { grow: [3, 5, "stem"] },
  "Zamioculcas zamiifolia": { wipe: true },
  "Zantedeschia aethiopica": { grow: [3, 4, "divide"], gloves: true },
  "Alocasia × mortfontanensis": { repot: 2, grow: [3, 5, "pups"], wipe: true, gloves: true },
  "Dendrobium nobile": { mix: ["bark"] },
  "Cymbidium": { repot: 2, mix: ["bark"], grow: [3, 5, "divide"] },
  "Mammillaria": { repot: 3 },
  "Opuntia ficus-indica": { mix: ["cactus"] },
  "Lithops lesliei": { mix: ["cactus"] },
  "Delosperma cooperi": { grow: [3, 8, "stem"] },
  "Agave americana": { mix: ["cactus"], grow: [3, 5, "pups"], gloves: true },
  "Ocimum basilicum": { prune: [[5, 9, "tips"]] },
  "Mentha spicata": { prune: [[11, 3, "base"]], grow: [3, 5, "divide"] },
  "Salvia rosmarinus": { prune: [[5, 6, "trim"]], grow: [5, 8, "stem"] },
  "Salvia officinalis": { prune: [[4, 5, "trim"]], grow: [5, 6, "stem"] },
  "Thymus vulgaris": { prune: [[4, 5, "trim"]], grow: [3, 6, "stem"] },
  "Origanum vulgare": { prune: [[5, 5, "trim"]], grow: [3, 5, "divide"] },
  "Origanum majorana": { prune: [[5, 5, "trim"]], grow: [3, 5, "divide"] },
  "Allium schoenoprasum": { grow: [3, 5, "divide"] },
  "Foeniculum vulgare": { prune: [[2, 3, "base"]] },
  "Laurus nobilis": { repot: 3, prune: [[6, 8, "back"]], grow: [8, 9, "stem"] },
  "Melissa officinalis": { prune: [[2, 3, "base"]], grow: [3, 5, "divide"] },
  "Aloysia citrodora": { prune: [[3, 4, "back"]] },
  "Artemisia dracunculus": { prune: [[7, 8, "back"]], grow: [3, 5, "divide"] },
  "Lavandula angustifolia": { prune: [[8, 9, "trim"]] },
  "Satureja montana": { prune: [[4, 5, "trim"]], grow: [6, 8, "stem"] },
  "Cymbopogon citratus": { grow: [3, 5, "divide"] },
  "Calendula officinalis": { prune: [[6, 9, "spent"]] },
  "Helichrysum italicum": { grow: [6, 8, "stem"] },
  "Cynara cardunculus": { prune: [[11, 11, "base"]], grow: [3, 5, "divide"] },
  "Pelargonium zonale": { prune: [[3, 6, "tips"], [6, 9, "spent"]], grow: [7, 8, "stem"] },
  "Pelargonium peltatum": { prune: [[3, 6, "tips"], [6, 9, "spent"]], grow: [7, 8, "stem"] },
  "Impatiens walleriana": { grow: [9, 10, "stem"] },
  "Viola × wittrockiana": { prune: [[3, 5, "spent"]] },
  "Tagetes erecta": { prune: [[6, 9, "spent"]] },
  "Dahlia pinnata": { prune: [[7, 10, "spent"]] },
  "Chrysanthemum × morifolium": { prune: [[6, 7, "tips"]] },
  "Dianthus caryophyllus": { prune: [[6, 8, "spent"]], grow: [2, 3, "stem"] },
  "Fuchsia": { prune: [[2, 5, "tips"]] },
  "Mandevilla sanderi": { prune: [[3, 5, "back"]], grow: [6, 6, "stem"], gloves: true },
  "Dimorphotheca ecklonis": { prune: [[6, 9, "spent"]], grow: [5, 5, "stem"] },
  "Iris × germanica": { grow: [7, 9, "divide"], gloves: true },
  "Paeonia lactiflora": { grow: [9, 11, "divide"] },
  "Convallaria majalis": { grow: [9, 11, "divide"] },
  "Hosta plantaginea": { grow: [3, 4, "divide"] },
  "Plumbago auriculata": { prune: [[3, 4, "back"]], grow: [7, 7, "stem"], gloves: true },
  "Rosa": { prune: [[2, 3, "thin"], [6, 9, "spent"]], grow: [9, 11, "wood"] },
  "Rhododendron simsii": { mix: ["acid"], prune: [[4, 5, "trim"]], grow: [4, 6, "stem"] },
  "Camellia japonica": { mix: ["acid"], prune: [[4, 6, "back"]] },
  "Gardenia jasminoides": { repot: 1, mix: ["acid"], prune: [[2, 3, "trim"]] },
  "Trachelospermum jasminoides": { prune: [[3, 5, "back"]], grow: [7, 10, "stem"] },
  "Nerium oleander": { prune: [[8, 9, "trim"]], gloves: true },
  "Hibiscus × rosa-sinensis": { repot: 3, prune: [[2, 3, "back"]], grow: [5, 5, "stem"] },
  "Citrus × limon": { repot: 3, prune: [[6, 8, "back"]] },
  "Citrus × aurantium": { repot: 3, prune: [[6, 8, "back"]] },
  "Citrus japonica": { repot: 3, prune: [[6, 8, "back"]] },
  "Olea europaea": { prune: [[5, 6, "thin"]], grow: [7, 9, "stem"] },
  "Ficus carica": { repot: 2, prune: [[6, 6, "tips"]], grow: [9, 11, "wood"], gloves: true },
  "Vitis vinifera": { prune: [[12, 1, "back"]], grow: [11, 2, "wood"] },
  "Vaccinium corymbosum": { mix: ["acid"], prune: [[2, 3, "thin"]], grow: [5, 6, "stem"] },
  "Buxus sempervirens": { prune: [[5, 8, "trim"]] },
  "Photinia × fraseri": { prune: [[4, 7, "trim"]], grow: [6, 8, "stem"] },
  "Acer palmatum": { repot: 2, prune: [[11, 1, "thin"]] },
  "Wisteria sinensis": { prune: [[1, 2, "back"], [7, 8, "back"]] },
  "Malus domestica": { repot: 3, prune: [[12, 2, "thin"]] },
  "Prunus persica": { prune: [[5, 8, "thin"]] },
  "Myrtus communis": { grow: [8, 9, "stem"] },
  "Passiflora caerulea": { repot: 3, prune: [[3, 4, "back"]], grow: [3, 5, "stem"] },
  "Viburnum tinus": { prune: [[4, 5, "trim"]], grow: [6, 8, "stem"] },
}
export const jobsOf = (plant: Pick<Plant, "type" | "species" | "wild">): Jobs => JOBS[careOf(plant).who!] ?? {}

type Type = NonNullable<Plant["type"]>
/** Ours, where no page says it. */
const MIX: Partial<Record<Type, Mix>> = { succulent: "cactus", tropical: "house", climber: "house", palm: "house", fern: "house", orchid: "bark" }
export function mixOf(plant: Pick<Plant, "type" | "species" | "wild">): readonly Mix[] {
  const { type } = careOf(plant)
  return carnivore(plant.species) ? ["bog"] : jobsOf(plant).mix ?? [type ? MIX[type] ?? "plain" : "house"]
}

/** Longer than any of the times of the year above, and over before the same one comes again. */
const PAST = 300
/** What is done so long before its time was done for it: ours. */
const BEFORE = 60
/** Faded flowers come all the time; the leaves are dusty again after a month: ours. */
const AGAIN = 14
export const DUSTY = 28
/** After how many days it may be done again, for what is not over once done: an herb is picked by its tips as long as it grows. */
export const againAfter = (cut: Cut, type: Plant["type"]): number | undefined => (cut === "spent" || (cut === "tips" && type === "herb") ? AGAIN : undefined)
/** The day since which it is time for something done in these months, or the day it will be. Once done it is over until next year, or for `every` so many days. */
export function turnOf(months: readonly [number, number], lat: number | null, last: number | undefined, today: number, every?: number): number {
  if (every !== undefined && last !== undefined) return season(months, lat, last + every, today)
  const open = season(months, lat, 0, today)
  return last !== undefined && last >= open - BEFORE ? season(months, lat, open + PAST, today) : open
}
