// A family with something in every table, for the tests of what keeps families apart and of what is left when one goes.
import { env } from "cloudflare:workers"
import { expect } from "vitest"
import type { Account, Exchange } from "../../shared/types.ts"
import { browser } from "./browser.ts"
import { call } from "./call.ts"
import { invite, me, of, post } from "./people.ts"

export const id = () => crypto.randomUUID(), idOf = async (cookie: string) => ((await me(cookie)) as Account).id
const jpeg = (mark: number) => new Blob([Uint8Array.from([0xff, 0xd8, 0xff, ...Array.from({ length: 40 }, () => mark)])])
export const form = (plant: string, mark: number) => { const f = new FormData(); f.set("plant", plant); f.set("at", String(Date.now())); f.set("small", jpeg(mark)); f.set("full", jpeg(mark)); return f }
export const face = (mark: number) => { const f = new FormData(); f.set("photo", jpeg(mark)); return f }

/** A family with something in every table. The names in it are said nowhere else. */
export async function fill(cookie: string, at: string | undefined, name: string, mark: number) {
  const has = { member: await idOf(cookie), place: id(), plant: id(), binned: id(), answer: id(), photo: id(), portrait: id(), endpoint: `https://push.example/${name}`, name }
  const changes = [
    { table: "place", id: has.place, add: true, set: { name: `${name} place`, kind: "room", position: 1 } },
    ...[has.plant, has.binned].map((p) => ({ table: "plant", id: p, add: true, set: { name: `${name} plant`, pot: "small", place: has.place } })),
    { table: "plant", id: has.binned, set: { removed: 1 } },
    { table: "answer", id: has.answer, add: true, set: { plant: has.plant, kind: "watered", at: Date.now() - 1000 } },
    { table: "home", id: "home", set: { have: "feed.green" } },
  ]
  expect((await (await post("/api/sync", { since: 0, changes }, cookie, of(at))).json<Exchange>()).refused).toEqual([])
  expect((await call(`/api/photo/${has.photo}`, { method: "PUT", body: form(has.plant, mark), headers: { cookie, ...of(at) } })).status).toBe(200)
  expect((await call(`/api/portrait/${has.portrait}`, { method: "PUT", body: face(mark), headers: { cookie } })).status).toBe(200)
  await invite(cookie, `${name} guest`, "adult", at)
  const { subscription } = await browser(name)
  expect((await call("/api/push", { method: "PUT", body: JSON.stringify(subscription), headers: { cookie } })).status).toBe(200)
  await post("/api/push/later", { endpoint: subscription.endpoint }, cookie, of(at))
  await post("/api/pin", {}, cookie)
  const h = at ?? "home"
  await env.DB.batch([
    env.DB.prepare("UPDATE home SET town = ?, lat = 45.46, lon = 9.19 WHERE id = ?").bind(`${name} town`, h),
    env.DB.prepare("INSERT INTO weather (home, id, rev, et0, rain, radiation, tmin, tmax) VALUES (?, '2027-04-12', 1, ?, 0, 13, 9, 19)").bind(h, mark / 100),
    env.DB.prepare("INSERT INTO warning (home, id, day, at) VALUES (?, ?, 1, ?)").bind(h, has.plant, mark),
    env.DB.prepare("INSERT INTO passkey (id, person, public_key, counter, transports, device, created) VALUES (?, ?, x'00', 0, '', 'x', 1)").bind(`finger-${name}`, has.member),
  ])
  return has
}
export type Has = Awaited<ReturnType<typeof fill>>

/** Everything that is kept of a family and of its people, row by row. */
export async function kept(h: string, who: string): Promise<unknown> {
  const DB = async (table: string, where: string, value: string) => [table, (await env.DB.prepare(`SELECT * FROM ${table} WHERE ${where} = ? ORDER BY 1, 2`).bind(value).all()).results]
  return Promise.all([
    ...["member", "place", "plant", "answer", "invite", "told", "weather", "warning"].map((t) => DB(t, "home", h)), DB("home", "id", h), DB("person", "id", who), ...["session", "pin", "passkey", "push", "portrait"].map((t) => DB(t, "person", who)),
    env.PHOTOS.prepare("SELECT id, home, plant, at, member, hex(small), hex(full), copied, listed FROM photo WHERE home = ?").bind(h).all().then((r) => r.results),
  ])
}
