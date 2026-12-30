import {
  type AuthenticationResponseJSON, generateAuthenticationOptions, generateRegistrationOptions, type RegistrationResponseJSON, verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server"
import { deviceOf, signIn } from "./auth.ts"
import type { Env } from "./env.ts"
import { alive } from "./families.ts"
import { account, type Call, type Handler, read, Refused } from "./http.ts"
import { MINUTE } from "./token.ts"

const no = () => new Refused(403, "finger")
const here = (c: Call) => ({ expectedOrigin: c.url.origin, expectedRPID: c.url.hostname, requireUserVerification: true })

/** Remembers a question for 5 minutes: one for each person who adds a phone, at most 100 from those who are entering. */
async function keep(env: Env, value: string, person: string | null): Promise<void> {
  const now = Date.now()
  const [, made] = await env.DB.batch([
    env.DB.prepare("DELETE FROM challenge WHERE expires <= ? OR person = ?").bind(now, person),
    env.DB.prepare("INSERT INTO challenge (value, person, expires) SELECT ?1, ?2, ?3 WHERE ?2 IS NOT NULL OR (SELECT count(*) FROM challenge WHERE person IS NULL) < 100").bind(value, person, now + 5 * MINUTE),
  ])
  if (!made?.meta.changes) throw new Refused(429, "too-many")
}
/** The question this answers, if it was asked to this person and is still open. It is spent either way. */
async function spend(env: Env, answer: unknown, person: string | null): Promise<string> {
  let value: unknown
  try {
    const said = (answer as RegistrationResponseJSON).response.clientDataJSON
    value = (JSON.parse(atob(said.replaceAll("-", "+").replaceAll("_", "/"))) as { challenge?: unknown }).challenge
  } catch { throw no() }
  if (typeof value !== "string") throw no()
  const open = await env.DB.prepare("DELETE FROM challenge WHERE value = ? AND person IS ? AND expires > ? RETURNING value").bind(value, person, Date.now()).first()
  if (!open) throw no()
  return value
}

const askNew: Handler = async (c) => {
  const me = account(c)
  const [who, mine] = await c.env.DB.batch<{ name: string; id: string }>([
    c.env.DB.prepare("SELECT name FROM person WHERE id = ?").bind(me.id),
    c.env.DB.prepare("SELECT id FROM passkey WHERE person = ?").bind(me.id),
  ])
  const options = await generateRegistrationOptions({
    rpName: "Potsy", rpID: c.url.hostname, userName: who!.results[0]!.name, userID: new TextEncoder().encode(me.id),
    excludeCredentials: mine!.results.map(({ id }) => ({ id })),
    authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
  })
  await keep(c.env, options.challenge, me.id)
  return Response.json(options)
}

const save: Handler = async (c) => {
  const me = account(c), body = await read(c), answer = body.answer as RegistrationResponseJSON
  const expectedChallenge = await spend(c.env, answer, me.id)
  const { registrationInfo } = await verifyRegistrationResponse({ response: answer, expectedChallenge, ...here(c) }).catch(() => { throw no() })
  if (!registrationInfo) throw no()
  const { id, publicKey, counter, transports } = registrationInfo.credential
  const made = await c.env.DB.prepare('INSERT INTO passkey (id, person, public_key, counter, transports, device, created, session, "by") SELECT ?, person, ?, ?, ?, ?, ?, hash, "by" FROM session WHERE hash = ? ON CONFLICT DO NOTHING')
    .bind(id, publicKey, counter, (transports ?? []).join(" "), deviceOf(body.device), Date.now(), me.session).run()
  if (!made.meta.changes) throw no()
  return Response.json({ id })
}

const ask: Handler = async (c) => {
  const options = await generateAuthenticationOptions({ rpID: c.url.hostname, userVerification: "required" })
  await keep(c.env, options.challenge, null)
  return Response.json(options)
}

const enter: Handler = async (c) => {
  const body = await read(c), answer = body.answer as AuthenticationResponseJSON
  const expectedChallenge = await spend(c.env, answer, null)
  const { DB } = c.env, key = await DB.prepare("SELECT id, public_key, counter FROM passkey WHERE id = ?").bind(String(answer.id)).first<{ id: string; public_key: number[]; counter: number }>()
  if (!key) throw no()
  const { verified, authenticationInfo } = await verifyAuthenticationResponse({
    response: answer, expectedChallenge, ...here(c), credential: { id: key.id, publicKey: new Uint8Array(key.public_key), counter: key.counter },
  }).catch(() => { throw no() })
  if (!verified) throw no()
  // only if it still stands; from now on it belongs to this session
  const device = await signIn(DB, body.device, "passkey", `id = ? AND ${alive("passkey.person")}`, key.id)
  const [entered] = await DB.batch<{ person: string }>([device.open, DB.prepare("UPDATE passkey SET counter = ?, used = ?, session = ? WHERE id = ?").bind(authenticationInfo.newCounter, Date.now(), device.key, key.id)]), who = entered?.results[0]
  if (!who) throw no()
  return Response.json({ id: who.person }, { headers: { "set-cookie": device.cookie } })
}

const remove: Handler = async (c) => {
  const me = account(c), body = await read(c)
  await c.env.DB.prepare("DELETE FROM passkey WHERE id = ? AND person = ?").bind(String(body.id ?? ""), me.id).run()
  return Response.json({ ok: true })
}

export const passkeyRoutes: Record<string, Handler> = {
  "POST /api/passkey/new": askNew,
  "POST /api/passkey/save": save,
  "POST /api/passkey/ask": ask,
  "POST /api/passkey/enter": enter,
  "POST /api/passkey/remove": remove,
}
