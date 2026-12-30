// The ways into an account, as a person uses them: a PIN, a finger, messages on a phone; and something that happens while one of them is on its way.
import { env } from "cloudflare:workers"
import { expect } from "vitest"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { cookieOf, of, post } from "./people.ts"
import { newPhone, type Phone } from "./phone.ts"

export const isIn = async (cookie: string): Promise<boolean> => (await call("/api/me", { headers: { cookie } })).status === 200
export async function pinOf(cookie: string, member?: string, at?: string): Promise<string> {
  const r = await post("/api/pin", { member }, cookie, of(at))
  expect(r.status).toBe(200)
  return (await r.json<{ pin: string }>()).pin
}
export const usePin = (pin: string) => post("/api/pin/use", { pin, device: "Android" })
/** A device that comes in with a PIN. */
export const enter = async (pin: string): Promise<string> => cookieOf(await usePin(pin))

const ask = async (what: "new" | "ask", cookie = "") => (await post(`/api/passkey/${what}`, {}, cookie)).json<{ challenge: string }>()
export const saveFinger = async (cookie: string, phone: Phone) => post("/api/passkey/save", { answer: await phone.create(await ask("new", cookie)), device: "Android" }, cookie)
/** Turns the finger on, on that device. */
export async function finger(cookie: string): Promise<Phone> {
  const phone = await newPhone()
  expect((await saveFinger(cookie, phone)).status).toBe(200)
  return phone
}
export const byFinger = async (phone: Phone) => post("/api/passkey/enter", { answer: await phone.get(await ask("ask")), device: "Android" })

/** The device takes messages, under this name. */
export async function messages(cookie: string, name: string): Promise<Response> {
  return call("/api/push", { method: "PUT", body: JSON.stringify((await browser(name)).subscription), headers: { cookie } })
}
/** Who would get one. */
export const reached = async () => (await env.DB.prepare("SELECT endpoint FROM push ORDER BY 1").all<{ endpoint: string }>()).results.map((r) => r.endpoint.split("/").pop())

/** Does something just before the next statement like this one reaches the database: what can happen between a look and what is written after it. Says whether it did. */
export function meanwhile(like: RegExp, act: () => Promise<unknown>): () => boolean {
  type Asks = Record<string, (this: unknown, ...a: unknown[]) => Promise<unknown>>
  const text = (s: unknown) => (s as { statement: string }).statement
  const db = Object.getPrototypeOf(env.DB) as Asks, one = Object.getPrototypeOf(env.DB.prepare("SELECT 1")) as Asks, undo: (() => void)[] = []
  let done = false
  const wrap = (kind: Asks, name: string, said: (self: unknown, a: unknown[]) => string[]) => {
    const was = kind[name]!
    kind[name] = async function (...a) {
      if (!done && said(this, a).some((sql) => like.test(sql))) { done = true; stop(); await act() }
      return was.apply(this, a)
    }
    undo.push(() => { kind[name] = was })
  }
  const stop = () => { for (const back of undo.splice(0)) back() }
  wrap(db, "batch", (_, [all]) => (all as unknown[]).map(text))
  for (const name of ["first", "run", "all"]) wrap(one, name, (self) => [text(self)])
  return () => { stop(); return done }
}
