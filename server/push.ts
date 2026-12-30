import { buildPushPayload } from "@block65/webcrypto-web-push"
import { langOf } from "./auth.ts"
import type { Env } from "./env.ts"
import { account, type Handler, read, Refused } from "./http.ts"

export interface Subscription { endpoint: string; p256dh: string; auth: string; origin: string }
export interface Message {
  title: string; body: string; lang: string
  /** One message of each kind at a time on the phone. */
  tag: "day" | "weather"
  /** Which family it is about, for someone who is in more than one. */
  family?: string
  /** For the number on the icon. */
  count?: number
  /** What can be answered from the message, where the phone allows it: these plants, and the words on the two buttons. */
  plants?: string[]; all?: string; later?: string
}

/** What takes the place of what, on the phone and at its maker's service: each kind by itself, and each family. That service takes 32 characters at most. */
const tagOf = ({ tag, family }: Message) => (family ? `${tag}-${family.replaceAll("-", "").slice(0, 24)}` : tag)

/** Hands a message to the phone maker's service, which has 6 hours to deliver it. "gone" means that device is no longer there. */
export async function send(env: Env, to: Subscription, m: Message): Promise<"sent" | "gone" | "failed"> {
  // Apple's own form: an iPhone shows it even if the app's worker does not answer. The other browsers just pass it on.
  const { title, body, lang, ...data } = m, tag = tagOf(m), badge: Record<string, string> = m.count === undefined ? {} : { app_badge: String(m.count) }
  const said = { web_push: 8030, mutable: true, notification: { title, body, lang, navigate: `${to.origin}/${m.family ? `?family=${m.family}` : ""}`, ...badge, data: { ...data, tag, sent: Date.now() } } }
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
  await c.env.DB.batch([c.env.DB.prepare(
    "INSERT INTO push (endpoint, person, p256dh, auth, origin, created, session, lang) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (endpoint) DO UPDATE SET person = ?2, p256dh = ?3, auth = ?4, origin = ?5, session = ?7, lang = ?8",
  ).bind(endpoint, me.id, browserKey(keys.p256dh, 65), browserKey(keys.auth, 16), c.url.origin, Date.now(), me.session, body.lang === undefined ? null : langOf(body.lang)),
    // a phone has one address at a time: what it had before no longer reaches anyone, though Google may still take messages for it
    c.env.DB.prepare("DELETE FROM push WHERE session = ? AND endpoint <> ?").bind(me.session, endpoint),
  ])
  return Response.json({ ok: true })
}
const forget: Handler = async (c) => {
  const me = account(c), body = await read(c)
  await c.env.DB.prepare("DELETE FROM push WHERE endpoint = ? AND person = ?").bind(String(body.endpoint ?? ""), me.id).run()
  return Response.json({ ok: true })
}

export const pushRoutes: Record<string, Handler> = { "GET /api/push": key, "PUT /api/push": register, "DELETE /api/push": forget }
