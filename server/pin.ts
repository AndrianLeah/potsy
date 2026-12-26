import { signIn, takeTry } from "./auth.ts"
import { type Handler, read, Refused, signedIn } from "./http.ts"
import { hash, MINUTE, newPin } from "./token.ts"

const createPin: Handler = async (c) => {
  const me = signedIn(c), body = await read(c), member = body.member === undefined ? me.id : String(body.member)
  if (member !== me.id && me.role !== "adult") throw new Refused(403, "adults-only")
  if (!(await c.env.DB.prepare("SELECT 1 FROM member WHERE id = ? AND removed = 0").bind(member).first())) throw new Refused(404, "unknown-person")
  const now = Date.now(), expires = now + 15 * MINUTE
  // Someone else may hold the same six digits: theirs are only taken over once they are spent.
  for (let i = 0; i < 5; i++) {
    const pin = newPin()
    const [, , made] = await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM pin WHERE member = ?").bind(member),
      c.env.DB.prepare("DELETE FROM pin WHERE used IS NOT NULL OR expires <= ?").bind(now - 60 * MINUTE),
      c.env.DB.prepare("INSERT INTO pin (hash, member, created, expires) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").bind(await hash(pin), member, now, expires),
    ])
    if (made?.meta.changes) return Response.json({ pin, expires })
  }
  throw new Refused(503, "try-again")
}

const usePin: Handler = async (c) => {
  const body = await read(c), giveBack = await takeTry(c.env)
  const key = await hash(String(body.pin ?? "").replaceAll(/\s/g, "")), now = Date.now()
  const taken = await c.env.DB.prepare(
    "UPDATE pin SET used = ?1 WHERE hash = ?2 AND used IS NULL AND expires > ?1 AND member IN (SELECT id FROM member WHERE removed = 0) RETURNING member",
  ).bind(now, key).first<{ member: string }>()
  if (!taken) {
    const spent = await c.env.DB.prepare("SELECT used FROM pin WHERE hash = ?").bind(key).first<{ used: number | null }>()
    throw spent ? new Refused(410, spent.used ? "pin-used" : "pin-expired") : new Refused(403, "pin-wrong")
  }
  await giveBack()
  return Response.json({ id: taken.member }, { headers: { "set-cookie": await signIn(c.env, taken.member, String(body.device ?? "")) } })
}

export const pinRoutes: Record<string, Handler> = { "POST /api/pin": createPin, "POST /api/pin/use": usePin }
