import { dayNumber, isoDay } from "../shared/day.ts"
import { isSpecies, isWild } from "../shared/species.ts"
import { ANSWERS, AT_ONCE, type Exchange, FACES, KINDS, POTS, NEARS, RAINS, SOILS, type Table, type Tables, TYPES } from "../shared/types.ts"
import { COUNT, REV } from "./count.ts"
import { type Handler, type Me, read, Refused, signedIn } from "./http.ts"

type Check = (v: unknown) => boolean
const oneOf = (all: readonly string[]): Check => (v) => all.includes(v as string)
const orNone = (check: Check): Check => (v) => v === null || check(v)
const flag: Check = (v) => v === 0 || v === 1
const days: Check = orNone((v) => typeof v === "number" && v >= 0 && v <= 1000)
/** A moment, or none. */
const moment: Check = orNone((v) => Number.isSafeInteger(v) && (v as number) > 0)
/** A day that there is. */
const day: Check = orNone((v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(dayNumber(v)) && isoDay(dayNumber(v)) === v)
const text = (v: unknown, most: number) => typeof v === "string" && v !== "" && v.length <= most && v === v.trim()
const name: Check = (v) => text(v, 40)
export const isId = (v: unknown): v is string => typeof v === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(v)

export const isNote: Check = (v) => typeof v === "string" && /^[a-z]{1,12}(\.[a-z]{1,12}){0,15}$/.test(v)

/** What a phone may write, field by field: `must` to create a row, `may` also to create it, `edit` afterwards. */
const TABLES: Record<string, { must?: Record<string, Check>; may: Record<string, Check>; edit: Record<string, Check> }> = {
  // the town and its weather are written by the server; a look for insects in days to come would keep everyone from the next one
  home: { may: {}, edit: { away_from: day, away_to: day, looked: (v) => day(v) && (v === null || dayNumber(v as string) <= Math.floor(Date.now() / 86_400_000) + 1), have: orNone((v) => typeof v === "string" && /^[a-z]{1,8}\.[a-z]{1,8}( [a-z]{1,8}\.[a-z]{1,8}){0,39}$/.test(v)) } },
  // people come in by invitation, and each decides on their own reminders
  member: { may: {}, edit: { remind: flag, remind_at: (v) => typeof v === "string" && /^([01]\d|2[0-3]):[03]0$/.test(v), cold: flag } },
  place: table({ name, kind: oneOf(KINDS), position: Number.isSafeInteger }, { faces: orNone(oneOf(FACES)), sun: orNone((v) => typeof v === "number" && v >= 0 && v <= 24), winter: orNone((v) => typeof v === "number" && v >= 0 && v <= 24), rain: (v) => RAINS.includes(v as 0), soil: orNone(oneOf(SOILS)) }, { removed: flag }),
  plant: table({ name, pot: oneOf(POTS) }, { type: orNone(oneOf(TYPES)), species: orNone(isSpecies), wild: orNone(isWild), place: orNone(isId), near: orNone(oneOf(NEARS)), photo: orNone(isId), amount: orNone((v) => text(v, 20)) }, { ask: days, still: days, ended: moment, removed: (v) => Number.isSafeInteger(v) && (v as number) >= 0 }),
  answer: { must: { plant: isId, kind: oneOf(ANSWERS), at: (v) => Number.isSafeInteger(v) && (v as number) > 0 }, may: { note: orNone(isNote) }, edit: { undone: flag } },
}
function table(must: Record<string, Check>, may: Record<string, Check>, later: Record<string, Check>) { return { must, may, edit: { ...must, ...may, ...later } } }

/** A plant that is gone for good. One with a name was removed by a server of before, which knew only yes and no: it is on its way to the bin. */
export const GONE = "removed = 1 AND name = ''"
/** Of the answers: a photo of the plant, with the id of its bytes; and one that someone took away. */
const PHOTO = "kind = 'photo'"
export const TAKEN = `${PHOTO} AND undone = 1`

/** The statement for one change, or nothing when it cannot be accepted. */
function statement(db: D1Database, me: Me, change: unknown, now: number): D1PreparedStatement | undefined {
  const { table, id, add, set } = (change ?? {}) as Record<string, unknown>
  const known = typeof table === "string" && Object.hasOwn(TABLES, table) ? TABLES[table] : undefined
  if (!known || !(isId(id) || (table === "home" && id === "home")) || typeof set !== "object" || set === null) return
  const given = Object.entries(set), checks = add === true ? { ...known.must, ...known.may } : known.edit
  if (!given.length || !given.every(([k, v]) => Object.hasOwn(checks, k) && checks[k]!(v))) return
  if (me.role !== "adult" && "removed" in set) return
  if (table === "member" && id !== me.id) return
  // where the home is and when everyone is away is for adults
  if (table === "home" && me.role !== "adult" && !given.every(([k]) => k === "looked" || k === "have")) return

  // the names of the columns are ours: the checks above let no other through
  if (add !== true) {
    const sets = given.map(([k, v]): [string, unknown[]] =>
      // the week in the bin counts from the first removal, by our clock
      table === "plant" && k === "removed" ? ["removed = CASE WHEN ? = 0 THEN 0 WHEN removed > 0 THEN removed ELSE ? END", [v, now]]
      // a photo taken away does not come back: its bytes are gone
      : table === "answer" && k === "undone" ? [`undone = CASE WHEN ${PHOTO} THEN max(undone, ?) ELSE ? END`, [v, v]]
      : [`${k} = ?`, [v]])
    // neither does a plant that is gone for good; and a young person takes away only their own photos
    const [where, who] = table === "plant" ? [` AND NOT (${GONE})`, []] : table === "answer" && me.role !== "adult" ? [` AND (NOT (${PHOTO}) OR member = ?)`, [me.id]] : ["", []]
    // to a phone the family it has open is always called "home"
    const [whose, which] = table === "home" ? ["id = ?", [me.home]] : ["home = ? AND id = ?", [me.home, id]]
    return db.prepare(`UPDATE ${table} SET rev = ${REV}, ${sets.map(([sql]) => sql).join(", ")} WHERE ${whose}${where}`).bind(...sets.flatMap(([, v]) => v), ...which, ...who)
  }
  if (!known.must || !Object.keys(known.must).every((k) => k in set)) return
  const row: Record<string, unknown> = { ...set, id, home: me.home }
  if (table === "answer") { row.member = me.id; row.at = Math.min(row.at as number, now) }
  const columns = Object.keys(row)
  return db.prepare(`INSERT INTO ${table} (rev, ${columns.join(", ")}) SELECT ${REV}, ${columns.map(() => "?").join(", ")} WHERE ${table === "answer" ? `EXISTS (SELECT 1 FROM plant WHERE home = ? AND id = ? AND NOT (${GONE}))` : "true"} ON CONFLICT DO NOTHING`).bind(...Object.values(row), ...(table === "answer" ? [me.home, row.plant] : []))
}

/** What can be written of these changes, and the ids of those that cannot. */
function sort(db: D1Database, me: Me, changes: unknown): { accepted: D1PreparedStatement[]; refused: string[] } {
  if (!Array.isArray(changes) || changes.length > AT_ONCE) throw new Refused(400, "broken")
  const refused: string[] = [], accepted: D1PreparedStatement[] = [], now = Date.now()
  for (const change of changes as unknown[]) {
    const s = statement(db, me, change, now)
    if (s) accepted.push(s)
    else refused.push(String((change as { id?: unknown } | null)?.id))
  }
  return { accepted, refused }
}

/** What a phone shows of each table. Not where exactly the home is: that is only for the weather. Someone's picture is that of their account, and only while they are in the family. */
const COLUMNS: Record<Table, string> = {
  home: "name, town, lat, tz, hardness, copied, photos, away_from, away_to, frost_last, frost_late, frost_first, looked, have, newest, hours", weather: "et0, rain, radiation, tmin, tmax", member: "name, role, remind, remind_at, cold, removed, CASE removed WHEN 0 THEN (SELECT picture FROM person WHERE person.id = member.id) END AS picture",
  place: "name, kind, faces, sun, winter, rain, soil, position, removed", plant: "name, type, species, wild, place, near, pot, photo, ask, still, amount, ended, removed", answer: "plant, member, kind, at, undone, note",
}
const NAMES = Object.keys(COLUMNS) as Table[]

/** Answers in one reply. All those of one exchange travel together, so this has to be well above AT_ONCE. */
const PAGE = 2000

const sync: Handler = async (c) => {
  const me = signedIn(c), { since, changes } = await read(c), db = c.env.DB
  if (!Number.isSafeInteger(since) || (since as number) < 0) throw new Refused(400, "broken")
  const { accepted, refused } = sort(db, me, changes)

  // One transaction: the count goes up, the changes go in, and what is read is exactly what this count holds.
  const writes = accepted.length ? [db.prepare(COUNT), ...accepted] : [], up = accepted.length ? 1 : 0
  // a phone ahead of us has seen what a restored database no longer has: it starts again
  const from = `CASE WHEN ?1 > ${REV} - ${up} THEN 0 ELSE ?1 END`
  const results = (await db.batch<unknown>([
    ...writes,
    db.prepare("SELECT rev FROM counter"),
    ...NAMES.map((t) => t === "home" ? db.prepare(`SELECT 'home' AS id, rev, ${COLUMNS[t]} FROM ${t} WHERE id = ?2 AND rev > ${from}`).bind(since, me.home) : db.prepare(`SELECT id, rev, ${COLUMNS[t]} FROM ${t} WHERE home = ?2 AND rev > ${from} ORDER BY ${t === "answer" ? `rev LIMIT ${PAGE + 1}` : "rowid"}`).bind(since, me.home)),
  ])).slice(writes.length).map((r) => r.results)

  const [[counter], ...found] = results as [[{ rev: number }], ...unknown[][]], { rev } = counter
  const rows = Object.fromEntries(NAMES.map((t, i) => [t, found[i]])) as { [T in Table]: Tables[T][] }
  // the page ends before the exchange that did not fit whole
  const more = rows.answer.length > PAGE, upTo = more ? rows.answer[PAGE]!.rev - 1 : rev
  if (more) rows.answer = rows.answer.filter((a) => a.rev <= upTo)
  return Response.json({ rev: upTo, rows, fresh: since === 0 || (since as number) > rev - up, more, refused } satisfies Exchange)
}

/** For a message answered without opening the app: it changes, and asks for nothing back. */
const change: Handler = async (c) => {
  const me = signedIn(c), { accepted, refused } = sort(c.env.DB, me, (await read(c)).changes)
  if (accepted.length) await c.env.DB.batch([c.env.DB.prepare(COUNT), ...accepted])
  return Response.json({ refused })
}

export const syncRoutes: Record<string, Handler> = { "POST /api/sync": sync, "POST /api/changes": change }
