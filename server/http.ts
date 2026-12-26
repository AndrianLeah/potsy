import type { Env } from "./env.ts"

export interface Me { id: string; role: "adult" | "young"; /** The mark of the device that asks. */ session: string }

/** What every handler gets. `me` is null when nobody is signed in. */
export interface Call {
  request: Request
  env: Env
  url: URL
  me: Me | null
}
export type Handler = (c: Call, rest: string) => Promise<Response>

/** Stops a handler with an answer the app can put into words. */
export class Refused extends Error {
  constructor(readonly status: number, readonly code: string) { super(code) }
}

export function signedIn(c: Call): Me {
  if (!c.me) throw new Refused(401, "signed-out")
  return c.me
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
