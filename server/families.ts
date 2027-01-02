// Which family. Everything the server asks of its databases names one: tests/server/guard.ts listens. Here is what rightly looks at more than one, and why.
import { DAY } from "../shared/day.ts"
import { BIN } from "../shared/types.ts"
import type { Env } from "./env.ts"

/** Written into a statement that is about all families, with the reason. Without it the tests stop. */
export const every = (why: string) => `/* every family: ${why} */`

/** Whether this person is in a family at all, one in the bin too: only then does their account open anything. */
export const alive = (who: string) => `EXISTS (SELECT 1 FROM member WHERE id = ${who} AND removed = 0 ${every("an account lives as long as it is in one")})`
/** Whether `me` is an adult in every family that `who` is in, those in the bin too: a PIN opens the whole account, and with it all of them. Both are names or numbers of values, never the values. */
export const everywhere = (who: string, me: string) =>
  `NOT EXISTS (SELECT 1 FROM member t WHERE t.id = ${who} AND t.removed = 0 ${every("all those the account opens")} AND NOT EXISTS (SELECT 1 FROM member a WHERE a.home = t.home AND a.id = ${me} AND a.role = 'adult' AND a.removed = 0))`

/** A family in the bin comes back only if it went there after this moment. The others are on their way out: nobody hears of them, and nobody can stop halfway what deletes them. */
export const binnedAfter = (now: number): number => now - BIN

export interface Home { id: string; name: string | null; tz: string; lat: number | null; away_from: string | null; away_to: string | null; /** See shared/hours.ts. */ hours: string | null }
const HOME = "SELECT id, name, tz, lat, away_from, away_to, hours FROM home WHERE removed = 0"
export const homeOf = (env: Env, id: string) => env.DB.prepare(`${HOME} AND id = ?`).bind(id).first<Home>()

const HALF_HOUR = 30 * 60_000
/** Those the scheduled run looks after, one after the other. Each run begins with another: where its time ends early, it is not always the same family that hears nothing. The day counts too: 48 runs a day would bring the same one back at the same time with 2, 3, 4, 6 or 8 of them. */
export async function families(env: Env, at: number): Promise<Home[]> {
  const { results: all } = await env.DB.prepare(`${HOME} ORDER BY id ${every("the scheduled run looks after each")}`).all<Home>()
  const first = all.length && (Math.floor((at % DAY) / HALF_HOUR) + Math.floor(at / DAY)) % all.length
  return [...all.slice(first), ...all.slice(0, first)]
}
