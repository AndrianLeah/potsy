import { signIn, takeTry } from "./auth.ts"
import { everywhere } from "./family.ts"
import { account, adult, type Handler, read, Refused } from "./http.ts"
import { hash, MINUTE, newPin } from "./token.ts"

const createPin: Handler = async (c) => {
  const me = account(c), body = await read(c), person = body.member === undefined ? me.id : String(body.member)
  if (person !== me.id) {
    const { home } = adult(c)
    const found = await c.env.DB.prepare(`SELECT ${everywhere("?2", "?3")} AS open FROM member WHERE home = ?1 AND id = ?2 AND removed = 0`).bind(home, person, me.id).first<{ open: number }>()
    if (!found) throw new Refused(404, "unknown-person")
    if (!found.open) throw new Refused(403, "other-family")
  }
  // one made on a device that came in with someone else's PIN is still theirs
  const by = person === me.id ? me.by : me.id
  const now = Date.now(), expires = now + 15 * MINUTE
  // Someone else may hold the same six digits: theirs are only taken over once they are spent.
  for (let i = 0; i < 5; i++) {
    const pin = newPin()
    const [, , made] = await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM pin WHERE person = ?").bind(person),
      c.env.DB.prepare("DELETE FROM pin WHERE used IS NOT NULL OR expires <= ?").bind(now - 60 * MINUTE),
      c.env.DB.prepare('INSERT INTO pin (hash, person, created, expires, "by") VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(await hash(pin), person, now, expires, by),
    ])
    if (made?.meta.changes) return Response.json({ pin, expires })
  }
  throw new Refused(503, "try-again")
}

const usePin: Handler = async (c) => {
  const body = await read(c), giveBack = await takeTry(c.env)
  const key = await hash(String(body.pin ?? "").replaceAll(/\s/g, "")), now = Date.now()
  const taken = await c.env.DB.prepare(
    'UPDATE pin SET used = ?1 WHERE hash = ?2 AND used IS NULL AND expires > ?1 AND person IN (SELECT id FROM member WHERE removed = 0) RETURNING person, "by"',
  ).bind(now, key).first<{ person: string; by: string | null }>()
  if (!taken) {
    const spent = await c.env.DB.prepare("SELECT used FROM pin WHERE hash = ?").bind(key).first<{ used: number | null }>()
    throw spent ? new Refused(410, spent.used ? "pin-used" : "pin-expired") : new Refused(403, "pin-wrong")
  }
  await giveBack()
  return Response.json({ id: taken.person }, { headers: { "set-cookie": await signIn(c.env, taken.person, String(body.device ?? ""), { by: taken.by }) } })
}

export const pinRoutes: Record<string, Handler> = { "POST /api/pin": createPin, "POST /api/pin/use": usePin }
