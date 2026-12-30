// Twice a day: whether a newer Potsy is out. The website is asked for one number, and is told nothing of the home.
import { version } from "../package.json"
import { isVersion, newer, SITE } from "../shared/version.ts"
import type { Env } from "./env.ts"
import { every } from "./families.ts"

/** What the server knows of itself stands in the row of each family, since that is what phones read. */
const ALL = every("the version of the server is the same for all")
const HALF_A_DAY = 12 * 3_600_000

/** What the phones hear: a version newer than this server's, or none. */
const tell = (env: Env, newest: string | null) => env.DB.batch([env.DB.prepare("UPDATE counter SET rev = rev + 1"), env.DB.prepare(`UPDATE home SET rev = (SELECT rev FROM counter), newest = ? ${ALL}`).bind(newest)])

/** Never fails: without an answer what was known stands, until the next time. */
export async function look(env: Env, now: number): Promise<void> {
  try {
    const home = await env.DB.prepare(`SELECT newest, newest_at FROM home ORDER BY rowid LIMIT 1 ${ALL}`).first<{ newest: string | null; newest_at: number | null }>()
    if (!home) return
    // this server was brought up to date since
    if (home.newest && !newer(home.newest, version)) { await tell(env, null); home.newest = null }
    // a scheduled run may come some seconds early
    if (home.newest_at !== null && now - home.newest_at < HALF_A_DAY - 60_000) return
    // written down first: a website in trouble is not asked every half hour
    await env.DB.prepare(`UPDATE home SET newest_at = ? ${ALL}`).bind(now).run()
    const r = await fetch(`${SITE}version.json`, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) throw new Error(`the website answers ${r.status}`)
    const latest = (await r.json<{ latest?: unknown } | null>())?.latest
    if (!isVersion(latest)) throw new Error("the website gives no version")
    const newest = newer(latest, version) ? latest : null
    if (newest !== home.newest) await tell(env, newest)
  } catch (e) { console.warn("version", String(e)) }
}
