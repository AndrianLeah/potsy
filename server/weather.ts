// The town and its weather, from Open-Meteo. Only this server asks it: it never sees a phone, nor who is asking.
import { LANGS } from "../shared/langs.ts"
import type { Weather } from "../shared/types.ts"
import type { Env } from "./env.ts"
import { type Handler, read, Refused, signedIn, words } from "./http.ts"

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

/** Brings the weather up to date, if a town was chosen and the last one is six hours old. It never fails: without it the phones go on with the season. */
export async function refresh(env: Env, now: number): Promise<void> {
  const home = await env.DB.prepare("SELECT lat, lon, tz, weather_at FROM home").first<{ lat: number | null; lon: number | null; tz: string; weather_at: number | null }>()
  // a scheduled run may come some seconds early
  if (!home || home.lat === null || home.lon === null || (home.weather_at !== null && now - home.weather_at < 6 * HOUR - 60_000)) return
  try {
    const days = daysOf(await ask("api", "forecast", {
      latitude: String(home.lat), longitude: String(home.lon), daily: VALUES.map(([, theirs]) => theirs).join(","),
      past_days: String(home.weather_at === null ? FIRST : 2), forecast_days: "8", timezone: home.tz,
    }))
    if (!days.length) return
    const names = VALUES.map(([name]) => name)
    await env.DB.batch([
      env.DB.prepare("UPDATE counter SET rev = rev + 1"),
      // the same value again is not news: it would travel to every phone
      ...days.map((d) => env.DB.prepare(
        `INSERT INTO weather (id, rev, ${names.join(", ")}) VALUES (?, (SELECT rev FROM counter), ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET rev = excluded.rev, ${names.map((n) => `${n} = excluded.${n}`).join(", ")} WHERE ${names.map((n) => `${n} IS NOT excluded.${n}`).join(" OR ")}`,
      ).bind(d.id, ...names.map((n) => d[n]))),
      env.DB.prepare("UPDATE home SET weather_at = ?").bind(now),
    ])
  } catch (e) { console.warn("weather", String(e)) }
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
  if (signedIn(c).role !== "adult") throw new Refused(403, "adults-only")
  const body = await read(c), name = words(body.name, "name", 100)
  const degrees = (v: unknown, most: number) => { if (typeof v !== "number" || !(Math.abs(v) <= most)) throw new Refused(400, "broken"); return Math.round(v * 100) / 100 }
  const lat = degrees(body.lat, 90), lon = degrees(body.lon, 180), { tz } = body
  if (!isZone(tz)) throw new Refused(400, "broken")
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE counter SET rev = rev + 1"),
    c.env.DB.prepare("UPDATE home SET rev = (SELECT rev FROM counter), town = ?, lat = ?, lon = ?, tz = ?, weather_at = NULL").bind(name, lat, lon, tz),
  ])
  await refresh(c.env, Date.now())
  return Response.json({ ok: true })
}

/** How hard the tap water is, in French degrees; null when nobody knows any more. */
const water: Handler = async (c) => {
  if (signedIn(c).role !== "adult") throw new Refused(403, "adults-only")
  const { hardness } = await read(c)
  if (hardness !== null && !(typeof hardness === "number" && hardness >= 0 && hardness <= 100)) throw new Refused(400, "hardness")
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE counter SET rev = rev + 1"),
    c.env.DB.prepare("UPDATE home SET rev = (SELECT rev FROM counter), hardness = ?").bind(hardness === null ? null : Math.round(hardness * 10) / 10),
  ])
  return Response.json({ ok: true })
}

export const weatherRoutes: Record<string, Handler> = { "POST /api/town/search": search, "PUT /api/town": choose, "PUT /api/water": water }
