import { type Answer, ANSWERS, AT_ONCE, type Exchange, FACES, KINDS, type Member, type Place, type Plant, POTS, TYPES } from "../shared/types.ts"
import { type Handler, type Me, read, Refused, signedIn } from "./http.ts"

type Check = (v: unknown) => boolean
const oneOf = (all: readonly string[]): Check => (v) => all.includes(v as string)
const orNone = (check: Check): Check => (v) => v === null || check(v)
const flag: Check = (v) => v === 0 || v === 1
const name: Check = (v) => typeof v === "string" && v !== "" && v.length <= 40 && v === v.trim()
export const isId = (v: unknown): v is string => typeof v === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(v)

/** What a phone may write, field by field: `must` to create a row, `may` also to create it, `edit` afterwards. */
const TABLES: Record<string, { must: Record<string, Check>; may: Record<string, Check>; edit: Record<string, Check> }> = {
  place: table({ name, kind: oneOf(KINDS), position: Number.isSafeInteger }, { faces: orNone(oneOf(FACES)), sun: orNone((v) => typeof v === "number" && v >= 0 && v <= 24), rain: flag }, { removed: flag }),
  plant: table({ name, pot: oneOf(POTS) }, { type: orNone(oneOf(TYPES)), place: orNone(isId), photo: orNone(isId) }, { removed: flag }),
  answer: { must: { plant: isId, kind: oneOf(ANSWERS), at: (v) => Number.isSafeInteger(v) && (v as number) > 0 }, may: {}, edit: { undone: flag } },
}
function table(must: Record<string, Check>, may: Record<string, Check>, later: Record<string, Check>) { return { must, may, edit: { ...must, ...may, ...later } } }

const REV = "(SELECT rev FROM counter)"
/** The statement for one change, or nothing when it cannot be accepted. */
function statement(db: D1Database, me: Me, change: unknown, now: number): D1PreparedStatement | undefined {
  const { table, id, add, set } = (change ?? {}) as Record<string, unknown>
  const known = typeof table === "string" && Object.hasOwn(TABLES, table) ? TABLES[table] : undefined
  if (!known || !isId(id) || typeof set !== "object" || set === null) return
  const given = Object.entries(set), checks = add === true ? { ...known.must, ...known.may } : known.edit
  if (!given.length || !given.every(([k, v]) => Object.hasOwn(checks, k) && checks[k]!(v))) return
  if (me.role !== "adult" && "removed" in set) return

  // the names of the columns are ours: the checks above let no other through
  if (add !== true) return db.prepare(`UPDATE ${table} SET rev = ${REV}, ${given.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`).bind(...given.map(([, v]) => v), id)
  if (!Object.keys(known.must).every((k) => k in set)) return
  const row: Record<string, unknown> = { ...set, id }
  if (table === "answer") { row.member = me.id; row.at = Math.min(row.at as number, now) }
  const columns = Object.keys(row)
  return db.prepare(`INSERT INTO ${table} (rev, ${columns.join(", ")}) VALUES (${REV}, ${columns.map(() => "?").join(", ")}) ON CONFLICT DO NOTHING`).bind(...Object.values(row))
}

/** Answers in one reply. All those of one exchange travel together, so this has to be well above AT_ONCE. */
const PAGE = 2000

const sync: Handler = async (c) => {
  const me = signedIn(c), { since, changes } = await read(c), db = c.env.DB, now = Date.now()
  if (!Number.isSafeInteger(since) || (since as number) < 0 || !Array.isArray(changes) || changes.length > AT_ONCE) throw new Refused(400, "broken")
  const refused: string[] = [], accepted: D1PreparedStatement[] = []
  for (const change of changes as unknown[]) {
    const s = statement(db, me, change, now)
    if (s) accepted.push(s)
    else refused.push(String((change as { id?: unknown } | null)?.id))
  }

  // One transaction: the count goes up, the changes go in, and what is read is exactly what this count holds.
  const writes = accepted.length ? [db.prepare("UPDATE counter SET rev = rev + 1"), ...accepted] : [], up = accepted.length ? 1 : 0
  // a phone ahead of us has seen what a restored database no longer has: it starts again
  const from = `CASE WHEN ?1 > ${REV} - ${up} THEN 0 ELSE ?1 END`
  const news = (columns: string, table: string, more = "") => db.prepare(`SELECT id, rev, ${columns} FROM ${table} WHERE rev > ${from}${more}`).bind(since)
  const results = (await db.batch<unknown>([
    ...writes,
    db.prepare("SELECT rev FROM counter"),
    news("name, role, removed", "member"),
    news("name, kind, faces, sun, rain, position, removed", "place"),
    news("name, type, place, pot, photo, removed", "plant"),
    news("plant, member, kind, at, undone", "answer", ` ORDER BY rev LIMIT ${PAGE + 1}`),
  ])).slice(writes.length).map((r) => r.results) as [[{ rev: number }], Member[], Place[], Plant[], Answer[]]

  const [[{ rev }], member, place, plant, answers] = results
  // the page ends before the exchange that did not fit whole
  const more = answers.length > PAGE, upTo = more ? answers[PAGE]!.rev - 1 : rev
  return Response.json({
    rev: upTo, rows: { member, place, plant, answer: more ? answers.filter((a) => a.rev <= upTo) : answers },
    fresh: since === 0 || (since as number) > rev - up, more, refused,
  } satisfies Exchange)
}

export const syncRoutes: Record<string, Handler> = { "POST /api/sync": sync }
