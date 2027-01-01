// What a copy holds, and the way back from it into an empty home. Used by the server, by scripts/restore.ts and by the tests.
import { isDrawing } from "../shared/drawings.ts"

/** The columns of each table that go into the copy. */
export const KEPT = {
  home: ["id", "name", "town", "lat", "lon", "tz", "hardness", "away_from", "away_to", "looked", "have", "removed"],
  person: ["id", "name", "lang", "picture"],
  portrait: ["id", "person"],
  member: ["home", "id", "name", "role", "remind", "remind_at", "cold", "removed"],
  place: ["home", "id", "name", "kind", "faces", "sun", "winter", "rain", "soil", "position", "removed"],
  plant: ["home", "id", "name", "type", "species", "wild", "place", "near", "pot", "photo", "ask", "still", "amount", "ended", "removed"],
  answer: ["home", "id", "plant", "member", "kind", "at", "undone", "note"],
  weather: ["home", "id", "et0", "rain", "radiation", "tmin", "tmax"],
  photo: ["home", "id", "plant", "at", "member"],
} as const
/** Those that do not: they are counted anew, or travel as files of their own. A test looks for any other. */
export const LEFT_OUT: Record<string, string[]> = {
  portrait: ["bytes", "copied"], home: ["rev", "weather_at", "weather_tried", "copied", "photos", "frost_last", "frost_late", "frost_first", "newest", "newest_at", "hours"], member: ["rev"], place: ["rev"], plant: ["rev"], answer: ["rev"], weather: ["rev"], photo: ["small", "full", "copied", "listed"],
}
type Kept = keyof typeof KEPT
type Row = Record<string, unknown> & { id: string }
/** Where a photo goes: in folders by its first two characters, since GitHub advises at most 3,000 files in one. */
export const photoPath = (id: string, small = false): string => `photos/${id.slice(0, 2)}/${id}${small ? ".small" : ""}.jpg`
/** Where it can be: in copies of before, and in what the app gives to download, all are together. */
export const photoPaths = (id: string, small = false): string[] => [photoPath(id, small), `photos/${id}${small ? ".small" : ""}.jpg`]

/** Where the photo of a person goes: there is one for each at most. */
export const portraitPath = (id: string): string => `people/${id}.jpg`

/** Cloudflare takes statements of 100 KB; in hexadecimal every byte is two. The photo of a person is smaller than this: see photos.ts. */
const MOST = 45_000
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"))
const hex = (bytes: Uint8Array): string => { let out = ""; for (const b of bytes) out += HEX[b]; return `X'${out}'` }

function rowsOf(file: string, value: unknown): Row[] {
  if (!Array.isArray(value) || !value.every((r) => typeof (r as Row | null)?.id === "string" && /^[\w-]+$/.test((r as Row).id))) throw new Error(`${file} is not a file of the copy`)
  return value as Row[]
}
function open(files: Record<string, string>, file: string): unknown { try { return JSON.parse(files[file] ?? "") } catch { throw new Error(`${file} is missing or broken`) } }

/** Rows as one statement after the other. A photo may be in the copy already: one that is taken away before the next copy has to leave it. The text goes in as hexadecimal: whatever a name has in it, nothing can be mistaken for a command. */
function* insert(table: Kept, rows: Row[]): Generator<string> {
  const columns: readonly string[] = KEPT[table], text = new TextEncoder(), rev = table !== "photo" && table !== "person", more = table === "photo" ? ["small, full, copied, ", "X'', X'', 2, "] : rev ? ["rev, ", "1, "] : ["", ""]
  // a row of before there were several families belongs to the first
  const value = (c: string) => (c === "home" ? "coalesce(value ->> 'home', 'home')" : `value ->> '${c}'`)
  const put = (some: string[]) => `INSERT OR REPLACE INTO ${table} (${more[0]}${columns.join(", ")}) SELECT ${more[1]}${columns.map(value).join(", ")} FROM json_each(CAST(${hex(text.encode(`[${some.join(",")}]`))} AS TEXT))`
  let some: string[] = [], size = 0
  for (const row of rows.map((r) => JSON.stringify(r))) {
    const n = text.encode(row).length + 1
    if (size + n > MOST) { yield put(some); some = []; size = 0 }
    some.push(row); size += n
  }
  if (some.length) yield put(some)
}

/** The photos of these people, which may be in the copy already too. A picture that is neither a drawing nor here is none: a letter is better than nothing in its place. */
function* portraits(people: Row[], photo: (path: string) => Uint8Array | undefined): Generator<string> {
  for (const { id, picture } of people) {
    if (typeof picture !== "string" || isDrawing(picture)) continue
    const bytes = /^[\w-]+$/.test(picture) ? photo(portraitPath(picture)) : undefined
    yield bytes && bytes.length <= MOST ? `INSERT OR REPLACE INTO portrait (id, person, bytes, copied) VALUES ('${picture}', '${id}', ${hex(bytes)}, 2)` : `UPDATE person SET picture = NULL WHERE id = '${id}'`
  }
}

/** The whole copy as statements for an empty home. All of the text is looked at before the first one. The people come last: until they are there the home is empty, and what was cut off can be run again. `photo` gives the bytes of a file, if it is there. */
export function* restoreSql(files: Record<string, string>, photo: (path: string) => Uint8Array | undefined): Generator<{ db: "DB" | "PHOTOS"; sql: string }> {
  const house = open(files, "home.json") as Record<string, unknown> | null, of = (key: string) => rowsOf("home.json", house?.[key])
  const parts = (folder: string) => Object.keys(files).filter((f) => f.startsWith(`${folder}/`)).sort().flatMap((f) => rowsOf(f, open(files, f)))
  const all: [Kept, Row[]][] = [["place", of("places")], ["plant", of("plants")], ["answer", parts("answers")], ["weather", parts("weather")], ["home", of("home")], ["person", of(house && "people" in house ? "people" : "members")], ["member", of("members")]]
  const photos = files["photos.json"] === undefined ? [] : rowsOf("photos.json", open(files, "photos.json"))

  for (const row of photos) {
    const [small, full] = [true, false].map((size) => photoPaths(row.id, size).map(photo).find((bytes) => bytes))
    if (!small || !full) continue
    for (const sql of insert("photo", [row])) yield { db: "PHOTOS", sql }
    for (const [column, bytes] of [["small", small], ["full", full]] as const)
      for (let i = 0; i < bytes.length; i += MOST) yield { db: "PHOTOS", sql: `UPDATE photo SET ${column} = CAST(${column} || ${hex(bytes.subarray(i, i + MOST))} AS BLOB) WHERE id = '${row.id}'` }
  }
  yield { db: "DB", sql: "UPDATE counter SET rev = 1" }
  for (const [table, rows] of all) {
    for (const sql of insert(table, rows)) yield { db: "DB", sql }
    if (table === "person") for (const sql of portraits(rows, photo)) yield { db: "DB", sql }
  }
}
