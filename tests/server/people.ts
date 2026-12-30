import { env } from "cloudflare:workers"
import { expect } from "vitest"
import { call } from "./call.ts"

export const SETUP = "a-setup-code-for-the-tests"
export const MINUTE = 60_000, DAY = 24 * 60 * MINUTE

export function post(path: string, body: unknown, cookie = "", headers: Record<string, string> = {}): Promise<Response> {
  return call(path, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", cookie, ...headers } })
}
/** The part of Set-Cookie a browser sends back. */
export function cookieOf(r: Response): string {
  return (r.headers.get("set-cookie") ?? "").split(";")[0]!
}
/** What the server says of whoever asks, in one of their families: without one, in that of before there were several. */
export async function me(cookie: string, family?: string): Promise<unknown> {
  return (await call("/api/me", { headers: { cookie, ...of(family) } })).json()
}
/** Says which family a request is about. */
export const of = (family?: string): Record<string, string> => (family ? { "x-home": family } : {})
/** One more family, made by someone who has an account. Gives its id. */
export async function family(cookie: string, name = "Nonni", more: object = {}, from?: string): Promise<string> {
  const r = await post("/api/family", { name, ...more }, cookie, of(from))
  expect(r.status).toBe(200)
  return (await r.json<{ id: string }>()).id
}
/** Elena creates the home. Its server does not look for a newer version, unless the test is about that: every other one counts what is asked of the world. */
export async function home({ looks = false } = {}): Promise<string> {
  const r = await post("/api/home", { setup: SETUP, name: "Elena", device: "Android" })
  expect(r.status).toBe(200)
  if (!looks) await env.DB.prepare("UPDATE home SET newest_at = ?").bind(Date.parse("2100-01-01")).run()
  return cookieOf(r)
}
export async function invite(cookie: string, name = "Bruno", role = "adult", family?: string): Promise<string> {
  const r = await post("/api/invite", { name, role }, cookie, of(family))
  expect(r.status).toBe(200)
  return ((await r.json()) as { link: string }).link.split("/i/")[1]!
}
/** A new person, entered from an invitation. */
export async function person(by: string, name = "Bruno", role = "adult", family?: string): Promise<string> {
  const r = await post("/api/join", { invite: await invite(by, name, role, family), name, device: "iPhone" })
  expect(r.status).toBe(200)
  return cookieOf(r)
}
/** The same person on one more device. */
export async function second(cookie: string, device = "Computer"): Promise<string> {
  const { pin } = await (await post("/api/pin", {}, cookie)).json<{ pin: string }>()
  return cookieOf(await post("/api/pin/use", { pin, device }))
}
