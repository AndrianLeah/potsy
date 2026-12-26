/** What the phones share. Ids are made on the phone, times are milliseconds since 1970, flags are 0 or 1. */
export const KINDS = ["room", "balcony", "garden"] as const
export const FACES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const
export const POTS = ["small", "medium", "large", "bed", "ground"] as const
/** Plants that drink alike. Picked by hand, until the catalogue knows the species. */
export const TYPES = ["succulent", "tropical", "climber", "palm", "fern", "orchid", "flowers", "bulb", "herb", "mediterranean", "shrub", "tree", "leafveg", "fruitveg", "rootveg"] as const
export const ANSWERS = ["watered", "moist", "all", "repotted", "fed", "sown", "planted", "harvested", "seen"] as const
type Flag = 0 | 1

interface Row { id: string; /** The exchange that last changed it, counted by the server. */ rev: number }
export interface Member extends Row { name: string; role: "adult" | "young"; removed: Flag }
export interface Place extends Row { name: string; kind: (typeof KINDS)[number]; faces: (typeof FACES)[number] | null; /** Hours of direct sun. */ sun: number | null; rain: Flag; position: number; removed: Flag }
export interface Plant extends Row { name: string; type: (typeof TYPES)[number] | null; place: string | null; pot: (typeof POTS)[number]; photo: string | null; removed: Flag }
export interface Answer extends Row { plant: string; member: string; kind: (typeof ANSWERS)[number]; at: number; undone: Flag }
export interface Tables { member: Member; place: Place; plant: Plant; answer: Answer }
export type Table = keyof Tables

/** One thing done on a phone, with only the fields it changed. `add` creates the row, and does nothing if it is there already. */
export interface Change { table: Table; id: string; add?: true; set: Record<string, unknown> }
/** How many changes go in one exchange. */
export const AT_ONCE = 200
export interface Exchange {
  rev: number
  rows: { [T in Table]: Tables[T][] }
  /** These rows take the place of everything the phone had. */
  fresh: boolean
  /** There are others: ask again from `rev`. */
  more: boolean
  /** Ids of changes that were not accepted. */
  refused: string[]
}
