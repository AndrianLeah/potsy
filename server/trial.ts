import { type Handler, read, Refused, signedIn } from "./http.ts"

const CHECK = /^(icon|link|finger|finger-in|signed-in|camera|offline|reminder-[1-9])$/, OUTCOME = /^[\w .:,-]{1,60}$/

/** Keeps the last outcome of each check for each device; anything it does not know is refused whole. */
const report: Handler = async (c) => {
  signedIn(c)
  const { device, system, checks, ...more } = await read(c)
  const list = checks && typeof checks === "object" ? Object.entries(checks as Record<string, unknown>) : []
  const known = list.length > 0 && list.every(([k, v]) => CHECK.test(k) && typeof v === "string" && OUTCOME.test(v))
  if (!known || Object.keys(more).length || typeof device !== "string" || !/^[\da-f-]{36}$/.test(device) || typeof system !== "string" || !OUTCOME.test(system)) throw new Refused(400, "broken")
  await c.env.DB.batch(list.map(([k, v]) => c.env.DB.prepare('INSERT INTO trial (device, "check", outcome, system, at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO UPDATE SET outcome = ?3, system = ?4, at = ?5').bind(device, k, v, system, Date.now())))
  return Response.json({ ok: true })
}

export const trialRoutes: Record<string, Handler> = { "POST /api/trial": report }
