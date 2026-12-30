// People make PINs, turn on fingers, sign out, make families, invite, take out, leave, in any order. After every step: no door opens a family in which someone who may hold it is not an adult.
// Who may hold what is written down here too, apart from the server: its own list cannot say that something is missing in it.
import { env } from "cloudflare:workers"
import { expect, test } from "vitest"
import { hash } from "../../server/token.ts"
import { call } from "./call.ts"
import { byFinger, finger, usePin } from "./devices.ts"
import { idOf } from "./full.ts"
import { cookieOf, home, of, person, post } from "./people.ts"
import type { Phone } from "./phone.ts"

/** Whose it is, and who else may hold it. */
interface Door { who: string; may: string[] }
interface Device extends Door { cookie: string }

/** The same numbers every time for the same start. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32 }

// The first of these starts notices each rule of doors.ts when it is taken away.
test.each([1, 6])("whatever people do, and in whatever order, no door opens more than it should (%i)", async (start) => {
  const done = new Map<string, number>(), next = dice(start), one = <T,>(all: T[]): T | undefined => all[Math.floor(next() * all.length)]
  const said = async <T,>(r: Response) => r.json<T>(), key = (cookie: string) => hash(cookie.slice(2))
  const elena = await home(), own: Device[] = []
  for (const cookie of [elena, await person(elena), await person(elena, "Carla"), await person(elena, "Paolo", "young")]) own.push({ cookie, who: await idOf(cookie), may: [] })
  /** Everything that may still open, by its mark in the database. An invitation is nobody's yet: it opens one family. */
  const doors = new Map<string, Door & { at?: string }>()
  let devices = [...own], fingers: (Door & { phone: Phone })[] = []
  for (const d of own) doors.set(await key(d.cookie), d)

  let inside: { home: string; id: string; role: string }[] = [], open: string[] = []
  const look = async () => {
    const [m, h, ...all] = await env.DB.batch<{ id: string }>([env.DB.prepare("SELECT m.home, m.id, m.role FROM member m JOIN home h ON h.id = m.home JOIN person p ON p.id = m.id WHERE m.removed = 0 ORDER BY h.rowid, p.rowid"), env.DB.prepare("SELECT id FROM home WHERE removed = 0 ORDER BY rowid"), ...["hash AS id FROM session", "hash AS id FROM pin WHERE used IS NULL", "id FROM passkey", "hash AS id FROM invite WHERE used IS NULL"].map((s) => env.DB.prepare(`SELECT ${s}`))])
    inside = m!.results as typeof inside; open = h!.results.map((r) => r.id)
    const there = new Set(all.flatMap((r) => r.results.map((x) => x.id)))
    for (const mark of doors.keys()) if (!there.has(mark)) doors.delete(mark)
    const standing = new Set<Door>(doors.values())
    devices = devices.filter((d) => standing.has(d)); fingers = fingers.filter((f) => standing.has(f))
  }
  const isAdult = (who: string, at: string) => inside.some((m) => m.home === at && m.id === who && m.role === "adult")
  /** A family that is open and where they are an adult, if there is one. */
  const theirs = (who: string) => one(open.filter((at) => isAdult(who, at))) ?? one(open) ?? "none", among = (at: string) => one(inside.filter((m) => m.home === at))?.id ?? "nobody"
  /** Rather one that someone else set up: there the list grows. */
  const device = () => one(devices.filter((d) => d.may.length > 0 && next() < 0.7)) ?? one(devices)!
  const comeIn = async (r: Response, door: Door) => { if (r.ok) { const d = { cookie: cookieOf(r), who: door.who, may: door.may }; devices.push(d); doors.set(await key(d.cookie), d) } return r }
  const invite = async (from: Device, at: string) => {
    const r = await post("/api/invite", { name: "X", role: next() < 0.7 ? "adult" : "young" }, from.cookie, of(at))
    if (!r.ok) return
    const token = (await said<{ link: string }>(r)).link.split("/i/")[1]!
    doors.set(await hash(token), { who: from.who, may: [from.who, ...from.may], at })
    return token
  }
  const doing: Record<string, () => Promise<Response | undefined>> = {
    pin: async () => {
      const from = device(), at = theirs(from.who), member = among(at), r = await post("/api/pin", { member }, from.cookie, of(at))
      if (!r.ok) return
      const { pin } = await said<{ pin: string }>(r), door = { who: member, may: [from.who, ...from.may].filter((x) => x !== member) }
      doors.set(await hash(pin), door)
      return next() < 0.8 ? comeIn(await usePin(pin), door) : r
    },
    finger: async () => { const from = one(devices)!, phone = await finger(from.cookie), f = { phone, who: from.who, may: from.may }; fingers.push(f); doors.set(phone.id, f); return new Response() },
    back: async () => { const f = one(fingers); return f && comeIn(await byFinger(f.phone), f) },
    signOut: async () => { const d = one(devices.filter((x) => !own.includes(x))); return d && post("/api/leave", {}, d.cookie) },
    // from here on it is their own phone that asks: one that someone else may hold would stay
    create: async () => { const { who, cookie } = one(own)!; return open.length > 3 ? undefined : post("/api/family", { name: "Nonni", people: own.map((o) => o.who).filter(() => next() < 0.4) }, cookie, of(theirs(who))) },
    join: async () => { const from = device(), at = theirs(from.who), token = await invite(from, at), to = one(own.filter((o) => !inside.some((m) => m.home === at && m.id === o.who))); return token === undefined || !to || next() < 0.2 ? undefined : post("/api/join", { invite: token }, to.cookie) },
    takeOut: async () => { const { who, cookie } = one(own)!, at = theirs(who); return call("/api/member", { method: "DELETE", body: JSON.stringify({ id: among(at) }), headers: { cookie, ...of(at) } }) },
    leave: async () => { const { who, cookie } = one(own)!; return post("/api/leave-family", {}, cookie, of(theirs(who))) },
    bin: async () => { const { who, cookie } = one(own)!; return open.length < 2 ? undefined : call("/api/family", { method: "DELETE", headers: { cookie, ...of(theirs(who)) } }) },
    unbin: async () => { const { who, cookie } = one(own)!, at = one(inside.filter((m) => m.id === who && !open.includes(m.home))); return at && post("/api/family/back", { id: at.home }, cookie) },
    // whoever has no family any more comes back as someone new
    again: async () => {
      const i = own.findIndex((o) => !inside.some((m) => m.id === o.who)), from = one(own.filter((_, n) => n !== i))!, token = i < 0 ? undefined : await invite(from, theirs(from.who))
      if (token === undefined) return
      const r = await post("/api/join", { invite: token, name: "Ada" }), cookie = cookieOf(r), d = { cookie, who: await idOf(cookie), may: [] }
      own[i] = d; devices.push(d); doors.set(await key(cookie), d)
      return r
    },
  }
  const often = ["pin", "pin", "pin", "pin", "pin", "pin", "finger", "back", "signOut", "create", "create", "join", "join", "join", "again", "takeOut", "takeOut", "leave", "bin", "unbin", "unbin"], story: string[] = []
  await look()
  for (let i = 0; i < 500; i++) {
    const what = one(often)!, r = await doing[what]!()
    if (r?.ok) { done.set(what, (done.get(what) ?? 0) + 1); story.push(what) }
    await look()
    const wrong: string[] = [], standing = new Set<Door>(doors.values())
    for (const [mark, d] of doors) {
      const opens = d.at ? [d.at] : inside.filter((m) => m.id === d.who).map((m) => m.home)
      if (opens.some((at) => d.may.some((who) => !isAdult(who, at)))) wrong.push(`${d.at ? "invitation" : "door"} ${mark}`)
    }
    // and nobody is shut out of their own phone while they are in a family
    for (const d of own) if (inside.some((m) => m.id === d.who) && !standing.has(d)) wrong.push(`own ${d.who}`)
    expect([i, story.slice(-4), wrong]).toEqual([i, story.slice(-4), []])
  }
  // it did all of it, more than once
  expect(Object.keys(doing).filter((what) => (done.get(what) ?? 0) < 2)).toEqual([])
})
