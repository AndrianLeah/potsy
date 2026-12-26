import { due, localTime } from "../shared/day.ts"
import { type Lang } from "../shared/langs.ts"
import { REMINDER } from "../shared/reminder.ts"
import type { Env } from "./env.ts"
import { send, type Subscription } from "./push.ts"

interface Row extends Subscription { lang: Lang; remind_at: string; reminded: string | null }

/** Every half hour: a reminder to each device whose person chose this time, or an earlier one that did not get through. */
export async function remind(env: Env, at: Date): Promise<void> {
  const home = await env.DB.prepare("SELECT tz FROM home").first<{ tz: string }>()
  if (!home) return
  const now = localTime(at, home.tz)
  const { results } = await env.DB.prepare(
    "SELECT p.endpoint, p.p256dh, p.auth, p.origin, p.reminded, m.lang, m.remind_at FROM push p JOIN member m ON m.id = p.member WHERE m.remind = 1 AND m.removed = 0",
  ).all<Row>()
  // one at a time: if a run is cut short, those left are still free for the next one
  for (const r of results.filter((r) => due(r, now))) {
    // Written down before sending: of two runs at once, only one finds the day still free.
    const mine = await env.DB.prepare("UPDATE push SET reminded = ?1 WHERE endpoint = ?2 AND reminded IS NOT ?1").bind(now.day, r.endpoint).run()
    if (!mine.meta.changes) continue
    const [title, body] = REMINDER[r.lang] ?? REMINDER.en
    const outcome = await send(env, r, { title, body: body.replace("{}", r.remind_at), lang: r.lang, count: 1 })
    if (outcome === "gone") await env.DB.prepare("DELETE FROM push WHERE endpoint = ?").bind(r.endpoint).run()
    if (outcome === "failed") await env.DB.prepare("UPDATE push SET reminded = ? WHERE endpoint = ?").bind(r.reminded, r.endpoint).run()
  }
}
