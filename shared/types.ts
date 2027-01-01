/** What the phones share. Ids are made on the phone, times are milliseconds since 1970, flags are 0 or 1. */
export const KINDS = ["room", "balcony", "garden"] as const
export const FACES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const
export const POTS = ["small", "medium", "large", "bed", "ground"] as const
/** Plants that drink alike. The species tells it, or someone picks it. */
export const TYPES = ["succulent", "tropical", "climber", "palm", "fern", "orchid", "flowers", "bulb", "herb", "mediterranean", "shrub", "tree", "leafveg", "fruitveg", "rootveg"] as const
/** The last five: the pot is still large enough, it was pruned, its leaves were cleaned, a photo, whose id is the photo's, and a step of a cure. */
export const ANSWERS = ["watered", "moist", "all", "repotted", "fed", "sown", "planted", "harvested", "seen", "trouble", "better", "same", "fits", "pruned", "cleaned", "photo", "cured"] as const
/** What the ground of a garden is made of. */
export const SOILS = ["sand", "loam", "clay"] as const
/** Where in a room a plant stands: right at the window, up to 3 metres from it, or further in. */
export const NEARS = ["window", "near", "far"] as const
export type Near = (typeof NEARS)[number]
/** How much of the rain reaches a place: none, all of it, or what is blown in, in the order they are asked. */
export const RAINS = [0, 2, 1] as const
type Flag = 0 | 1

interface Row { id: string; /** The exchange that last changed it, counted by the server. */ rev: number }
/** The home of a family, always "home" to its phones: its town, to know its weather, and the clock everyone's days follow. */
export interface Home extends Row { /** What the family is called, once someone said it. */ name: string | null; town: string | null; lat: number | null; tz: string; /** Of the tap water, in French degrees: 10 mg of limestone in a litre each. */ hardness: number | null; /** When the last nightly copy ended. */ copied: number | null; /** How full the space for the photos is, in hundredths. */ photos: number; /** Everyone is away from this day until that one: "2027-04-24". */ away_from: string | null; away_to: string | null; /** When it usually stops freezing there, when it does in a late year, and when it usually starts again, as days of the year. 0 where it hardly ever freezes, null until it is known. */ frost_last: number | null; frost_late: number | null; frost_first: number | null; /** The day someone last looked under the leaves for insects. */ looked: string | null; /** What there is for the plants, "feed.green soil.cactus". */ have: string | null; /** A version of Potsy newer than the server's, "1.2.0"; null when there is none. */ newest: string | null; /** The weather hour by hour, as text: see hours.ts. None before the town is known, or from a server of before. */ hours?: string | null }
/** A day at home, "2027-04-13": water evaporated and fallen in mm, light in MJ per square metre, the lowest and the highest temperature. Days to come are the forecast. */
export interface Weather extends Row { et0: number; rain: number; radiation: number; tmin: number; tmax: number }
export interface Member extends Row { name: string; role: "adult" | "young"; /** Wants the daily reminder, at this time, and the warnings of frost and heat. */ remind: Flag; remind_at: string; cold: Flag; removed: Flag; /** The name of a drawing or the id of a photo; none is the first letter of the name. A phone of before has not heard of it. */ picture?: string | null }
export interface Place extends Row { name: string; kind: (typeof KINDS)[number]; faces: (typeof FACES)[number] | null; /** Hours of direct sun in the middle of the summer, and in that of the winter, where someone corrected what is worked out: see sun.ts. */ sun: number | null; winter?: number | null; /** 1: it rains on it; 2: only a little is blown in. */ rain: (typeof RAINS)[number]; soil: (typeof SOILS)[number] | null; position: number; removed: Flag }
/** How long a plant stays in the bin. */
export const BIN = 7 * 86_400_000
export interface Plant extends Row { name: string; type: (typeof TYPES)[number] | null; /** Its scientific name, as Kew writes it or as in common.ts. */ species: string | null; /** Where it grows wild: see `Found`. */ wild: string | null; place: string | null; /** In a room, how far from its window: nobody has said it yet where it is missing. */ near?: Near | null; pot: (typeof POTS)[number]; photo: string | null; /** Typical days after water at which to ask. A phone works it out, the server compares. */ ask: number | null; /** The same number once "still moist" is the last answer: it counts from the water too, or from that answer when no water is known. */ still: number | null; /** "12 plants", "2 rows": of a crop, in anyone's words. */ amount: string | null; /** When this crop was over: it leaves the lists, and its story stays. */ ended: number | null; /** 0, or the moment it went to the bin; 1 when it is gone for good. */ removed: number }
/** Gone for good: only its id is left, so that every phone hears of it. */
export const isGone = (plant: Plant): boolean => plant.removed === 1 && plant.name === ""
export interface Answer extends Row { plant: string; member: string; kind: (typeof ANSWERS)[number]; at: number; undone: Flag; /** Of a trouble: what was seen and answered, and last the cause it was taken for, "yellow.fall.wetsoil.wet"; of "better" and "same" that cause; of a step of its cure both, "mites.rinse". Of a new pot: the size before and after, "small.medium" */ note: string | null }
export interface Tables { home: Home; weather: Weather; member: Member; place: Place; plant: Plant; answer: Answer }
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

/** Who is signed in, as they are in the family the phone asked about; in the first of theirs, when they are not in that one. `home` is null for someone whose families are all in the bin. */
export interface Account {
  id: string; name: string; lang: string
  home: string | null; role: Member["role"] | null
  families: { id: string; name: string | null; role: Member["role"]; /** 0, or when it went to the bin: only its adults hear of it. */ removed: number }[]
  /** For a young person, theirs that are in the bin: the phone keeps its copy, with what waits there, since they may come back within the week. */
  closed: string[]
}
/** Who is on the way in, and on which devices everyone is: only for the screen that shows it. */
export interface Family {
  /** Those for whom the one asking may make a PIN and sign out a phone: themselves, and whoever is only in families where they are an adult. */
  accounts: string[]
  invites: { id: string; name: string; role: Member["role"]; expires: number }[]
  devices: { id: string; member: string; device: string; seen: number; /** The one that asks. */ here: boolean }[]
}
