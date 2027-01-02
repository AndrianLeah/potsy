import { buildPushPayload } from "@block65/webcrypto-web-push"
import { ownName } from "../shared/families.ts"
import { langOf } from "./auth.ts"
import type { Env } from "./env.ts"
import { account, type Handler, read, Refused } from "./http.ts"

export interface Subscription { endpoint: string; p256dh: string; auth: string; origin: string }
export interface Message {
  title: string; body: string; lang: string
  /** One message of each kind at a time on the phone. */
  tag: "day" | "weather" | "hail" | "wind" | "heat"
  /** Which family it is about: the answers on it go there, and a tap opens it. */
  family: string
  /** For the number on the icon. */
  count?: number
  /** What can be answered from the message, where the phone allows it: these plants, and the words on the two buttons. */
  plants?: string[]; all?: string; later?: string
}

/** Hands a message to the phone maker's service, which has 6 hours to deliver it. "gone" means that device is no longer there. */
export async function send(env: Env, to: Subscription, m: Message): Promise<"sent" | "gone" | "failed"> {
  // Apple's own form: an iPhone shows it even if the app's worker does not answer. The other browsers just pass it on.
  const { title, body, lang, ...data } = m, tag = ownName(m.tag, m.family), badge: Record<string, string> = m.count === undefined ? {} : { app_badge: String(m.count) }
  const said = { web_push: 8030, mutable: true, notification: { title, body, lang, navigate: `${to.origin}/?family=${m.family}`, ...badge, data: { ...data, tag, sent: Date.now() } } }
  try {
    const { body, headers, method } = await buildPushPayload(
      { data: said, options: { ttl: 6 * 3600, urgency: "high", topic: tag } },
      { endpoint: to.endpoint, expirationTime: null, keys: { p256dh: to.p256dh, auth: to.auth } },
      { subject: to.origin, publicKey: env.VAPID_PUBLIC, privateKey: env.VAPID_PRIVATE },
    )
    const r = await fetch(to.endpoint, { method, headers, body, signal: AbortSignal.timeout(10_000) })
    if (!r.ok) console.warn("push", new URL(to.endpoint).hostname, r.status)
    return r.ok ? "sent" : r.status === 404 || r.status === 410 ? "gone" : "failed"
  } catch (e) {
    console.warn("push", new URL(to.endpoint).hostname, String(e))
    return "failed"
  }
}

const key: Handler = async (c) => { account(c); return Response.json({ key: c.env.VAPID_PUBLIC ?? "" }) }

/** A browser key of this many bytes, as browsers write it. */
function browserKey(value: unknown, bytes: number): string {
  const text = typeof value === "string" ? value.replace(/=+$/, "") : ""
  if (!/^[\w-]+$/.test(text) || text.length !== Math.ceil((bytes * 4) / 3)) throw new Refused(400, "broken")
  return text
}
const register: Handler = async (c) => {
  const me = account(c), body = await read(c), keys = (body.keys ?? {}) as Record<string, unknown>
  const endpoint = typeof body.endpoint === "string" && body.endpoint.length < 1000 && URL.canParse(body.endpoint) ? body.endpoint : ""
  if (!endpoint.startsWith("https://")) throw new Refused(400, "broken")
  const [made] = await c.env.DB.batch([c.env.DB.prepare(
    "INSERT INTO push (endpoint, person, p256dh, auth, origin, created, session, lang) SELECT ?1, person, ?2, ?3, ?4, ?5, hash, ?6 FROM session WHERE hash = ?7 ON CONFLICT (endpoint) DO UPDATE SET person = excluded.person, p256dh = ?2, auth = ?3, origin = ?4, session = excluded.session, lang = ?6",
  ).bind(endpoint, browserKey(keys.p256dh, 65), browserKey(keys.auth, 16), c.url.origin, Date.now(), body.lang === undefined ? null : langOf(body.lang), me.session),
    // a phone has one address at a time: what it had before no longer reaches anyone, though Google may still take messages for it
    c.env.DB.prepare("DELETE FROM push WHERE session = ? AND endpoint <> ?").bind(me.session, endpoint),
  ])
  if (!made?.meta.changes) throw new Refused(401, "signed-out")
  return Response.json({ ok: true })
}
const forget: Handler = async (c) => {
  const me = account(c), body = await read(c)
  await c.env.DB.prepare("DELETE FROM push WHERE endpoint = ? AND person = ?").bind(String(body.endpoint ?? ""), me.id).run()
  return Response.json({ ok: true })
}

export const pushRoutes: Record<string, Handler> = { "GET /api/push": key, "PUT /api/push": register, "DELETE /api/push": forget }
