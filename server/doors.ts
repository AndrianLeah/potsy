// The doors of an account: a device that is in, a PIN, a finger, and where messages go. Who may hold one, and when it closes, is said here and nowhere else.
//
// A door never opens a family in which someone who may hold it is not an adult. Only the device that asks stays, with its finger and its messages: it may be the last one of the last adult. A PIN made there for someone else opens no more than that device does.
// And nobody shuts others out unasked: see `othersIn` and `leftOut`.
// Who may hold it: `by` of a session, a PIN and a finger, as a list of ids besides whose it is, or NULL when there is nobody else. Messages have no list: they go with the device they were asked on.
import { REV } from "./count.ts"
import { alive } from "./families.ts"

/** The list for what is made on the device `s` for this person: whoever may hold that device, and whoever asks. Themselves it does not say. */
export const holders = (person: string) => `nullif((SELECT json_group_array(value) FROM (SELECT value FROM json_each(s."by") UNION SELECT s.person) WHERE value <> ${person}), '[]')`

/** What someone comes back in with by themselves: a device that is in, or a finger. `now` is the number of a value. */
const doors = (now: string) => `(SELECT person, "by" FROM session WHERE expires > ${now} UNION ALL SELECT person, "by" FROM passkey)`
/** Whether another adult of the family ?1 is still in there once ?2 has gone: on a device or with a finger that ?2 cannot hold. */
export const othersIn = (now: string) => `EXISTS (SELECT 1 FROM member a JOIN ${doors(now)} d ON d.person = a.id WHERE a.home = ?1 AND a.id <> ?2 AND a.role = 'adult' AND a.removed = 0 AND NOT EXISTS (SELECT 1 FROM json_each(d."by") WHERE value = ?2))`
/** Who of these people of a family would be out of every device if `me` took them along into a new one: someone who stays behind may hold each of theirs. */
export async function leftOut(DB: D1Database, home: string, me: string, people: string[]): Promise<string[]> {
  const along = "SELECT value FROM json_each(?3)", stays = `value NOT IN (SELECT ?2 UNION SELECT id FROM member WHERE home = ?1 AND removed = 0 AND role = 'adult' AND id IN (${along}))`
  const theirs = `SELECT 1 FROM ${doors("?4")} d WHERE d.person = m.id`
  const { results } = await DB.prepare(`SELECT id FROM member m WHERE home = ?1 AND removed = 0 AND id <> ?2 AND id IN (${along}) AND EXISTS (${theirs}) AND NOT EXISTS (${theirs} AND NOT EXISTS (SELECT 1 FROM json_each(d."by") WHERE ${stays}))`)
    .bind(home, me, JSON.stringify(people), Date.now()).all<{ id: string }>()
  return results.map((r) => r.id)
}

const MEMBERS = "SELECT id FROM member WHERE home = ?1 AND removed = 0"
/** Whoever came into this family, or went out of it, in the same step: their row has its number. So when nobody did, nothing closes. */
const just = (removed: 0 | 1) => `SELECT id FROM member WHERE home = ?1 AND removed = ${removed} AND rev = ${REV}`
/** Of a device that is not in any more, or that nobody wrote down. */
const LOOSE = "(session IS NULL OR session NOT IN (SELECT hash FROM session))"

/** Closes what these people have that can be held by someone who is this. By the list of each: a finger outlives the device it was turned on with. */
function close(DB: D1Database, home: string, here: string, people: string, holder: string): D1PreparedStatement[] {
  const these = `person IN (${people}) AND EXISTS (SELECT 1 FROM json_each("by") WHERE value ${holder})`
  return [
    DB.prepare(`DELETE FROM pin WHERE ${these}`).bind(home),
    DB.prepare(`DELETE FROM session WHERE ${these} AND hash <> ?2`).bind(home, here),
    DB.prepare(`DELETE FROM passkey WHERE ${these} AND session IS NOT ?2`).bind(home, here),
    // who holds a loose one is not known; the phones still in register again when they open
    DB.prepare(`DELETE FROM push WHERE person IN (${people}) AND ${LOOSE}`).bind(home),
  ]
}

/** After those who come into a family are written, in the same step. */
export const cameIn = (DB: D1Database, home: string, here: string): D1PreparedStatement[] => close(DB, home, here, just(0), `NOT IN (${MEMBERS} AND role = 'adult')`)

/** After whoever goes out of a family is written, in the same step: what they may hold of the others no longer opens it, nor does an invitation of theirs. */
export const wentOut = (DB: D1Database, home: string, here: string): D1PreparedStatement[] => [
  ...close(DB, home, here, MEMBERS, `IN (${just(1)})`),
  DB.prepare(`DELETE FROM invite WHERE home = ?1 AND used IS NULL AND ("by" IN (${just(1)}) OR EXISTS (SELECT 1 FROM json_each(held) WHERE value IN (${just(1)})))`).bind(home),
  DB.prepare(`DELETE FROM told WHERE home = ?1 AND endpoint IN (SELECT endpoint FROM push WHERE person IN (${just(1)}))`).bind(home),
  ...outEverywhere(DB),
]

/** Whoever is in no family any more has no way in. */
export const outEverywhere = (DB: D1Database): D1PreparedStatement[] =>
  ["push", "passkey", "pin", "session", "challenge"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE person IS NOT NULL AND NOT ${alive(`${t}.person`)}`))

/** A lost phone. What is loose goes with it, since it may have been on that one; a PIN stays: it may be for the new phone. */
export const lost = (DB: D1Database, session: string, person: string): D1PreparedStatement[] => [
  DB.prepare("DELETE FROM session WHERE hash = ?").bind(session),
  ...["push", "passkey"].map((t) => DB.prepare(`DELETE FROM ${t} WHERE person = ? AND ${LOOSE}`).bind(person)),
]

/** Whoever signs out by themselves: the finger stays, to come back with. */
export const signedOut = (DB: D1Database, session: string): D1PreparedStatement[] => [
  DB.prepare("DELETE FROM push WHERE session = ?").bind(session), DB.prepare("DELETE FROM session WHERE hash = ?").bind(session),
]
