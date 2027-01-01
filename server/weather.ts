// The town and its weather, from Open-Meteo. Only this server asks it: it never sees a phone, nor who is asking.
import type { Hours } from "../shared/hours.ts"
import { LANGS } from "../shared/langs.ts"
import type { Weather } from "../shared/types.ts"
import { COUNT, REV } from "./count.ts"
import type { Env } from "./env.ts"
import { every } from "./families.ts"
import { adult, type Handler, read, Refused, signedIn, words } from "./http.ts"

type Day = Omit<Weather, "rev">
/** Our name for each value, theirs, and what a day on Earth can give. */
const VALUES = [
  ["et0", "et0_fao_evapotranspiration", 0, 25], ["rain", "precipitation_sum", 0, 2000], ["radiation", "shortwave_radiation_sum", 0, 50],
  ["tmin", "temperature_2m_min", -70, 60], ["tmax", "temperature_2m_max", -70, 60],
] as const
const HOUR = 3_600_000
/** The most the forecast goes back: what was watered before the town was known gets its real weather too. */
const FIRST = 92

async function ask<T>(host: string, path: string, query: Record<string, string>): Promise<T> {
  const r = await fetch(`https://${host}.open-meteo.com/v1/${path}?${new URLSearchParams(query).toString()}`, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`Open-Meteo ${r.status}`)
  return r.json()
}
/** The days that make sense. */
function daysOf(answer: unknown): Day[] {
  const daily = (answer as { daily?: Record<string, unknown> } | null)?.daily, list = (key: string) => { const v = daily?.[key]; return Array.isArray(v) ? (v as unknown[]) : [] }
  return list("time").flatMap((id, i) => {
    const values = VALUES.map(([name, theirs, least, most]) => { const v = list(theirs)[i]; return typeof v === "number" && v >= least && v <= most ? ([name, v] as const) : null })
    return typeof id === "string" && /^\d{4}-\d\d-\d\d$/.test(id) && values.every((v) => v !== null) ? [{ id, ...Object.fromEntries(values) } as Day] : []
  })
}

/** The same for the hours, with how many decimals we keep. `before`: what Open-Meteo gives for the hour that ends at its time, and not for the one that begins: https://open-meteo.com/en/docs */
const HOURLY = [
  ["t", "temperature_2m", -70, 60, 1, false], ["code", "weather_code", 0, 99, 0, true], ["gust", "wind_gusts_10m", 0, 400, 1, true],
  ["rain", "precipitation", 0, 500, 1, true], ["snow", "snowfall", 0, 200, 1, true], ["wet", "relative_humidity_2m", 0, 100, 0, false],
] as const
/** As the phones read them, or nothing when there are too few to be of use. */
function hoursOf(answer: unknown): string | null {
  const hourly = (answer as { hourly?: Record<string, unknown> } | null)?.hourly, list = (key: string) => { const v = hourly?.[key]; return Array.isArray(v) ? (v as unknown[]) : [] }
  const time = list("time"), from = time[0]
  if (typeof from !== "number" || !Number.isSafeInteger(from) || time.some((at, i) => at !== from + i * 3600)) return null
  const all = Object.fromEntries(HOURLY.map(([name, theirs, least, most, decimals, before]) => {
    const of = list(theirs)
    return [name, time.map((_, i) => { const v = of[before ? i + 1 : i]; return typeof v === "number" && v >= least && v <= most ? Number(v.toFixed(decimals)) : null })]
  })) as Omit<Hours, "from">
  return all.t.filter((v) => v !== null).length < 48 ? null : JSON.stringify({ from: from * 1000, ...all } satisfies Hours)
}
/** Days of a year before each month. The 29th of February counts as the day after it. */
const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
/** Years of the past from which the frost is known. */
const YEARS = 20
/** When it usually stops freezing, when it does in a year that is late (one of ten), and when it usually starts again: days of the year, 0 where most years have none. In the south the winter lies in the middle of the year. */
export function frosts(time: readonly string[], lowest: readonly (number | null)[], south: boolean): { last: number; late: number; first: number } {
  /** The day of a year that begins in the middle of winter, and back. */
  const turn = (day: number) => (south ? (day > 182 ? day - 182 : day + 183) : day)
  const spring = new Map<string, number>(), autumn = new Map<string, number>()
  let year = ""
  time.forEach((day, i) => {
    // read piece by piece, thousands of times: a date for each would take longer than what is free
    if (day.slice(0, 4) !== year) { year = day.slice(0, 4); spring.set(year, 0); autumn.set(year, 366) }
    const t = lowest[i]
    if (typeof t !== "number" || t > 0) return
    const n = turn(BEFORE[Number(day.slice(5, 7)) - 1]! + Number(day.slice(8)))
    if (n <= 182) spring.set(year, Math.max(spring.get(year)!, n))
    else autumn.set(year, Math.min(autumn.get(year)!, n))
  })
  const sorted = (of: Map<string, number>) => [...of.values()].sort((a, b) => a - b), back = (n: number) => (south ? (n > 183 ? n - 183 : n + 182) : n)
  const a = sorted(spring), b = sorted(autumn), last = a[Math.floor(a.length / 2)] ?? 0, late = a[Math.floor(a.length * 0.9)] ?? 0, start = b[Math.floor((b.length - 1) / 2)] ?? 366
  return { last: last && back(last), late: last && back(late), first: start === 366 ? 0 : back(start) }
}
/** Every family that lives in one town: it has one weather, so it is asked for once and written for all of them. */
const THERE = `lat = ? AND lon = ? AND tz = ? AND removed = 0 ${every("a town has one weather, whoever lives in it")}`
const placeOf = (home: Town) => [home.lat, home.lon, home.tz] as const
/** After the days, and apart: without the hours the phones go on with those of before, or with the days. */
async function bringHours(env: Env, home: Town): Promise<void> {
  try {
    const hours = hoursOf(await ask("api", "forecast", {
      latitude: String(home.lat), longitude: String(home.lon), hourly: HOURLY.map(([, theirs]) => theirs).join(","),
      // late blight needs two whole days of the last ones
      timeformat: "unixtime", timezone: "GMT", past_days: "6", forecast_days: "4",
    }))
    if (hours) await env.DB.batch([
      env.DB.prepare(COUNT),
      env.DB.prepare(`UPDATE home SET rev = ${REV}, hours = ? WHERE hours IS NOT ? AND ${THERE}`).bind(hours, hours, ...placeOf(home)),
    ])
  } catch (e) { console.warn("hours", String(e)) }
}
/** Asked once for each town, and again at the next weather if it does not answer. Whoever comes to live where somebody knows it has it from them. */
async function learnFrost(env: Env, home: Town, now: number): Promise<void> {
  const tell = (last: number, late: number, first: number) => env.DB.batch([
    env.DB.prepare(COUNT),
    env.DB.prepare(`UPDATE home SET rev = ${REV}, frost_last = ?, frost_late = ?, frost_first = ? WHERE frost_last IS NULL AND ${THERE}`).bind(last, late, first, ...placeOf(home)),
  ])
  try {
    const known = await env.DB.prepare(`SELECT frost_last AS last, frost_late AS late, frost_first AS first FROM home WHERE frost_last IS NOT NULL AND ${THERE} LIMIT 1`).bind(...placeOf(home)).first<ReturnType<typeof frosts>>()
    if (known) { await tell(known.last, known.late, known.first); return }
    const before = new Date(now).getUTCFullYear(), { daily } = await ask<{ daily?: { time?: unknown; temperature_2m_min?: unknown } }>("archive-api", "archive", {
      latitude: String(home.lat), longitude: String(home.lon), start_date: `${before - YEARS}-01-01`, end_date: `${before - 1}-12-31`, daily: "temperature_2m_min", timezone: home.tz,
    })
    // not whole: another time
    if (!Array.isArray(daily?.time) || !Array.isArray(daily.temperature_2m_min) || daily.time.length < YEARS * 365 || daily.temperature_2m_min.filter((t) => typeof t === "number").length < YEARS * 330) return
    const { last, late, first } = frosts(daily.time as string[], daily.temperature_2m_min as (number | null)[], home.lat < 0)
    await tell(last, late, first)
  } catch (e) { console.warn("frost", String(e)) }
}

interface Town { lat: number; lon: number; tz: string }
const TOWN = "SELECT lat, lon, tz FROM home WHERE removed = 0 AND lat IS NOT NULL AND lon IS NOT NULL"
/** One town a run, where the weather of a family is six hours old: the one that has waited longest since it was last tried, so that a town without an answer does not hold up the others. A run may come some seconds early. */
export async function refresh(env: Env, now: number): Promise<void> {
  const home = await env.DB.prepare(`${TOWN} AND (weather_at IS NULL OR weather_at <= ?) ORDER BY weather_tried, weather_at, id LIMIT 1 ${every("whose turn it is")}`).bind(now - 6 * HOUR + 60_000).first<Town>()
  if (home) await bring(env, home, now)
}
/** Brings the weather of a family up to date, and with it that of all who live in the same town. It never fails: without it the phones go on with the season. */
async function bring(env: Env, home: Town, now: number): Promise<void> {
  const [, asked] = await env.DB.batch<{ weather: number; frost: number }>([
    env.DB.prepare(`UPDATE home SET weather_tried = ? WHERE ${THERE}`).bind(now, ...placeOf(home)),
    env.DB.prepare(`SELECT max(weather_at IS NULL) AS weather, max(frost_last IS NULL) AS frost FROM home WHERE ${THERE}`).bind(...placeOf(home)),
  ])
  /** What someone who lives there does not have yet. */
  const missing = asked!.results[0]
  try {
    const days = daysOf(await ask("api", "forecast", {
      latitude: String(home.lat), longitude: String(home.lon), daily: VALUES.map(([, theirs]) => theirs).join(","),
      past_days: String(missing?.weather ? FIRST : 2), forecast_days: "8", timezone: home.tz,
    }))
    const names = VALUES.map(([name]) => name)
    if (days.length) await env.DB.batch([
      env.DB.prepare(COUNT),
      // the same value again is not news: it would travel to every phone
      env.DB.prepare(
        `INSERT INTO weather (home, id, rev, ${names.join(", ")}) SELECT h.id, d.value ->> 'id', ${REV}, ${names.map((n) => `d.value ->> '${n}'`).join(", ")} FROM json_each(?) AS d JOIN home h WHERE ${THERE}
         ON CONFLICT (home, id) DO UPDATE SET rev = excluded.rev, ${names.map((n) => `${n} = excluded.${n}`).join(", ")} WHERE ${names.map((n) => `${n} IS NOT excluded.${n}`).join(" OR ")}`,
      ).bind(JSON.stringify(days), ...placeOf(home)),
      env.DB.prepare(`UPDATE home SET weather_at = ? WHERE ${THERE}`).bind(now, ...placeOf(home)),
    ])
  } catch (e) { console.warn("weather", String(e)) }
  await bringHours(env, home)
  if (missing?.frost) await learnFrost(env, home, now)
}

const search: Handler = async (c) => {
  signedIn(c)
  const body = await read(c), name = words(body.name, "name"), lang = LANGS.find((l) => l === body.lang) ?? "en"
  const found = await ask<{ results?: Record<string, unknown>[] }>("geocoding-api", "search", { name, count: "6", language: lang.split("-")[0]! }).catch(() => { throw new Refused(502, "other") })
  const towns = (found?.results ?? []).filter((r) => typeof r.name === "string" && typeof r.latitude === "number" && typeof r.longitude === "number" && typeof r.timezone === "string")
    .map((r) => ({ name: r.name, where: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude, tz: r.timezone }))
  return Response.json({ towns })
}

const isZone = (tz: unknown): tz is string => { try { return typeof tz === "string" && Boolean(new Intl.DateTimeFormat("en", { timeZone: tz })) } catch { return false } }
const choose: Handler = async (c) => {
  const me = adult(c), body = await read(c), name = words(body.name, "name", 100)
  const degrees = (v: unknown, most: number) => { if (typeof v !== "number" || !(Math.abs(v) <= most)) throw new Refused(400, "broken"); return Math.round(v * 100) / 100 }
  const lat = degrees(body.lat, 90), lon = degrees(body.lon, 180), { tz } = body
  if (!isZone(tz)) throw new Refused(400, "broken")
  await c.env.DB.batch([
    c.env.DB.prepare(COUNT),
    c.env.DB.prepare(`UPDATE home SET rev = ${REV}, town = ?, lat = ?, lon = ?, tz = ?, weather_at = NULL, hours = NULL, frost_last = NULL, frost_late = NULL, frost_first = NULL WHERE id = ?`).bind(name, lat, lon, tz, me.home),
  ])
  await bring(c.env, (await c.env.DB.prepare(`${TOWN} AND id = ?`).bind(me.home).first<Town>())!, Date.now())
  return Response.json({ ok: true })
}

/** How hard the tap water is, in French degrees; null when nobody knows any more. */
const water: Handler = async (c) => {
  const me = adult(c), { hardness } = await read(c)
  if (hardness !== null && !(typeof hardness === "number" && hardness >= 0 && hardness <= 100)) throw new Refused(400, "hardness")
  await c.env.DB.batch([
    c.env.DB.prepare(COUNT),
    c.env.DB.prepare(`UPDATE home SET rev = ${REV}, hardness = ? WHERE id = ?`).bind(hardness === null ? null : Math.round(hardness * 10) / 10, me.home),
  ])
  return Response.json({ ok: true })
}

export const weatherRoutes: Record<string, Handler> = { "POST /api/town/search": search, "PUT /api/town": choose, "PUT /api/water": water }
