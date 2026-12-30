import type { Env } from "./env.ts"

/** Someone with an account, whichever families they are in. */
export interface Person { id: string; /** The mark of the device that asks. */ session: string; /** Who made the PIN this device came in with, when it was someone else. */ by: string | null }
/** The same person in the family the request is about. */
export interface Me extends Person { home: string; role: "adult" | "young" }

/** What every handler gets. `person` is null when nobody is signed in, `me` also when they are not in that family. */
export interface Call {
  request: Request
  env: Env
  url: URL
  person: Person | null
  me: Me | null
}
export type Handler = (c: Call, rest: string) => Promise<Response>

/** Stops a handler with an answer the app can put into words. */
export class Refused extends Error {
  constructor(readonly status: number, readonly code: string) { super(code) }
}

/** For what is about the person alone. */
export function account(c: Call): Person {
  if (!c.person) throw new Refused(401, "signed-out")
  return c.person
}
/** For what is about a family: only someone who is in it. */
export function signedIn(c: Call): Me {
  account(c)
  if (!c.me) throw new Refused(403, "not-in-family")
  return c.me
}
export function adult(c: Call): Me {
  const me = signedIn(c)
  if (me.role !== "adult") throw new Refused(403, "adults-only")
  return me
}

export async function read(c: Call): Promise<Record<string, unknown>> {
  const body: unknown = await c.request.json().catch(() => null)
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Refused(400, "broken")
  return body as Record<string, unknown>
}

export function words(value: unknown, field: string, longest = 40): string {
  const text = typeof value === "string" ? value.trim() : ""
  if (!text || text.length > longest) throw new Refused(400, field)
  return text
}
