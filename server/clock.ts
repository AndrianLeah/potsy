// Every half hour: who hears that a plant needs a look, and that frost or heat is coming.
import { waits } from "../shared/away.ts"
import { outside, shelterOf } from "../shared/base.ts"
import { clock, dayNumber, due, isoDay, localTime } from "../shared/day.ts"
import { feedDay } from "../shared/feed.ts"
import type { Lang } from "../shared/langs.ts"
import { cold, goesOn, HOT, night as nightAt } from "../shared/sky.ts"
import type { Plant } from "../shared/types.ts"
import { dates, listed } from "../src/when.ts"
import type { Env } from "./env.ts"
import { every, families, type Home, homeOf } from "./families.ts"
import { type House, houseAt, isDue } from "./house.ts"
import { type Handler, read, signedIn } from "./http.ts"
import { type Message, send, type Subscription } from "./push.ts"
import { wordsOf } from "./words.ts"

const HOUR = 3_600_000
/** `more`: this person is in another family too. */
interface Phone extends Subscription { lang: Lang; created: number; more: number }

/** One family in one run. What it has is read at most once, and only when there is someone to tell. */
interface Turn { env: Env; home: Home; at: number; house: () => Promise<House> }
/** Each family by itself: what goes wrong in one does not silence the others. */
export async function talk(env: Env, at: number): Promise<void> {
  for (const home of await families(env, at)) {
    let read: Promise<House> | undefined
    const turn: Turn = { env, home, at, house: () => (read ??= houseAt(env, home, at)) }
    for (const say of [remind, warn]) try { await say(turn) } catch (e) { console.warn(say.name, String(e)) }
  }
}

/**
 * One message, once in each family. It is written down before sending: of two runs at once only one finds the phone still free,
 * and a run that is cut short leaves the others to the next. What did not get through becomes free again.
 * A phone that is gone is forgotten, but not in its first hour: Google may not know a new one yet (seen: for some seconds it answers now "gone", now "sent").
 */
async function once(env: Env, home: string, phone: Phone, column: "reminded" | "later" | "warned", was: unknown, is: unknown, message: () => Message | null): Promise<void> {
  const set = (to: unknown, from: unknown) => env.DB.prepare(`INSERT INTO told (endpoint, home, ${column}) SELECT endpoint, ?2, ?3 FROM push WHERE endpoint = ?1 ON CONFLICT (endpoint, home) DO UPDATE SET ${column} = excluded.${column} WHERE ${column} IS ?4`).bind(phone.endpoint, home, to, from).run()
  if (!(await set(is, was)).meta.changes) return
  const m = message(), outcome = m && await send(env, phone, m), fresh = Date.now() - phone.created < HOUR
  if (outcome === "gone" && !fresh) await env.DB.prepare("DELETE FROM push WHERE endpoint = ?").bind(phone.endpoint).run()
  else if (outcome === "gone" || outcome === "failed") await set(was, is)
}

const byName = (lang: Lang, plants: Plant[]) => { const c = new Intl.Collator(lang, { numeric: true, sensitivity: "base" }); return plants.map((p) => p.name).sort(c.compare) }

/** The devices of those who are in a family, with what they were told of it. */
const devices = (told: string) => `SELECT p.endpoint, p.p256dh, p.auth, p.origin, p.created, coalesce(p.lang, n.lang) AS lang, ${told},
  EXISTS (SELECT 1 FROM member o JOIN home h ON h.id = o.home AND h.removed = 0 WHERE o.id = m.id AND o.home <> m.home AND o.removed = 0 ${every("whether a message has to say which one it is about")}) AS more
  FROM member m JOIN person n ON n.id = m.id JOIN push p ON p.person = m.id LEFT JOIN told t ON t.endpoint = p.endpoint AND t.home = m.home WHERE m.home = ? AND m.removed = 0`
type Said = Omit<Message, "family">
/** Whoever is in more than one family reads which one a message is about. */
const about = (home: Home, p: Phone, m: Said): Message => { const t = wordsOf(p.lang); return { ...m, family: home.id, ...(p.more && { title: t.inFamily(home.name ?? t.tabs.home, m.title) }) } }

/** More would not fit in a message. */
const MOST = 50
/** A reminder to each phone whose person chose this time, or an earlier one that did not get through, or put it off until now. On a day with nothing to look at, none; none while everyone is away, and the evening before it names those that would not last until the return. */
async function remind({ env, home, at, house: open }: Turn): Promise<void> {
  const now = localTime(new Date(at), home.tz), { away_from: from, away_to: to } = home, away = from !== null && to !== null && from < to
  if (away && from <= now.day && now.day < to) return
  const { results } = await env.DB.prepare(
    `${devices("t.reminded, t.later, m.remind_at")} AND m.remind = 1`,
  ).bind(home.id).all<Phone & { remind_at: string; reminded: string | null; later: number | null }>()
  const phones = results.filter((r) => due(r, now) || (r.later !== null && r.later <= at))
  if (!phones.length) return
  const house = await open(), eve = away && isoDay(dayNumber(from) - 1) === now.day, dawn = house.sky.clock.start(house.today)
  const said = (p: Plant) => { const l = house.last.get(p.id); return Math.max(l?.watered ?? 0, l?.all ?? 0, l?.moist ?? 0) >= dawn }
  // the same as on Today of the phones
  const plants = house.plants.filter((p) => isDue(house, p) || (eve && !said(p) && !waits(p) && isDue(house, p, dayNumber(to!) - 1)))
  // the feed goes with the water; before leaving there is enough to do
  const hungry = eve ? [] : plants.filter((p) => feedDay(p, house.last.get(p.id) ?? {}, home.lat, house.sky.clock.day, house.today) === house.today)
  /** Written once for each language. */
  const written = new Map<Lang, Said>(), write = (lang: Lang): Said => {
    const t = wordsOf(lang), list = (of: Plant[]) => listed(lang, byName(lang, of), t.count.more), names = list(plants), few = plants.length <= MOST ? { plants: plants.map((x) => x.id), all: plants.length > 1 ? t.allWatered : t.watered, later: t.afterwards } : {}
    return { title: eve ? t.leaving : t.count.toCheck(plants.length), body: eve ? t.waterBefore(names) : hungry.length ? `${names}\n${t.toFeed(list(hungry))}` : names, lang, tag: "day", count: plants.length, ...few }
  }
  for (const p of phones) {
    const message = (): Message | null => {
      if (!plants.length) return null
      if (!written.has(p.lang)) written.set(p.lang, write(p.lang))
      return about(home, p, written.get(p.lang)!)
    }
    if (due(p, now)) await once(env, home.id, p, "reminded", p.reminded, now.day, message)
    // put off, but the day is over
    else await once(env, home.id, p, "later", p.later, null, () => (localTime(new Date(p.later!), home.tz).day === now.day ? message() : null))
  }
}

/** From three in the afternoon there is still light to bring the pots in. */
const AFTERNOON = 15 * 60
/** Frost tonight or strong heat tomorrow: once for a whole spell, to each phone whose person wants it. */
async function warn({ env, home, at, house: open }: Turn): Promise<void> {
  if (localTime(new Date(at), home.tz).minutes < AFTERNOON) return
  const { results } = await env.DB.prepare(
    `${devices("t.warned")} AND m.cold = 1`,
  ).bind(home.id).all<Phone & { warned: number | null }>()
  if (!results.length) return
  const house = await open(), { sky, plants, places, last } = house, night = nightAt(sky, at), tomorrow = house.today + 1
  const told = new Map((await env.DB.prepare("SELECT id, day, at FROM warning WHERE home = ?").bind(home.id).all<{ id: string; day: number; at: number }>()).results.map((w) => [w.id, w]))
  const minded = new Map([...last].flatMap(([id, l]) => (l.seen ? [[id, nightAt(sky, l.seen)] as const] : [])))

  const inCold = cold(plants, places, minded, sky, night), low = sky.at(night)?.tmin ?? 0, high = sky.at(tomorrow)?.tmax ?? 0
  const hot = high >= HOT && plants.some((p) => outside(p.place ? places.get(p.place) : undefined))
  // what nobody has heard of in this spell is written down with its moment
  const news = [
    ...inCold.filter((p) => !goesOn(told.get(p.id)?.day, night, sky, (w) => w.tmin < shelterOf(p))).map((p) => ({ id: p.id, day: night, at })),
    ...(hot && !goesOn(told.get("heat")?.day, tomorrow, sky, (w) => w.tmax >= HOT) ? [{ id: "heat", day: tomorrow, at }] : []),
  ]
  if (news.length) await env.DB.batch(news.map((n) => env.DB.prepare("INSERT OR REPLACE INTO warning (home, id, day, at) VALUES (?, ?, ?, ?)").bind(home.id, n.id, n.day, n.at)))
  for (const n of news) told.set(n.id, n)

  for (const p of results) {
    const fresh = (id: string, day: number) => { const w = told.get(id); return w !== undefined && w.day === day && w.at > (p.warned ?? 0) }
    const names = inCold.filter((x) => fresh(x.id, night)), t = wordsOf(p.lang), { degrees } = dates(p.lang), base = { lang: p.lang, tag: "weather" as const }
    if (names.length) await once(env, home.id, p, "warned", p.warned, at, () => about(home, p, { ...base, title: t.tonight(degrees(low)), body: t.shelter(listed(p.lang, byName(p.lang, names), t.count.more)) }))
    else if (hot && fresh("heat", tomorrow)) await once(env, home.id, p, "warned", p.warned, at, () => about(home, p, { ...base, title: t.hotDay(degrees(high)), body: t.hotAbout }))
  }
}

/** "Later" on a reminder: in two hours, at half past eleven at the latest. After that the day of that message is over, and the new one has its own reminder. */
const later: Handler = async (c) => {
  const me = signedIn(c), body = await read(c), home = await homeOf(c.env, me.home), now = Date.now()
  const { day, start } = clock(home!.tz), last = start(day(now) + 1) - HOUR / 2, at = Math.min(now + 2 * HOUR, last), night = now < start(day(now)) + 5 * HOUR
  await c.env.DB.prepare("INSERT INTO told (endpoint, home, later) SELECT endpoint, ?2, ?3 FROM push WHERE endpoint = ?1 AND person = ?4 ON CONFLICT (endpoint, home) DO UPDATE SET later = excluded.later").bind(String(body.endpoint ?? ""), me.home, !night && at > now ? at : null, me.id).run()
  return Response.json({ ok: true })
}
export const clockRoutes: Record<string, Handler> = { "POST /api/push/later": later }
