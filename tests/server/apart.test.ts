// A family never sees anything of another, nor changes it: every route is asked by someone who is in one, with everything they could know of the other.
import { env } from "cloudflare:workers"
import { beforeEach, expect, test, vi } from "vitest"
import { routes } from "../../server/routes.ts"
import { call } from "./call.ts"
import { face, fill, form, type Has, id, idOf, kept } from "./full.ts"
import { family, home, of, person, post } from "./people.ts"

let elena: string, nonni: string, ours: Has, theirs: Has, invited: string, device: string
beforeEach(async () => {
  vi.stubGlobal("fetch", () => Promise.resolve(Response.json({ results: [] })))
  elena = await home()
  // Elena makes it, Anna takes her out: nobody is in both
  nonni = await family(elena, "Theirs")
  const anna = await person(elena, "Theirs Anna", "adult", nonni)
  expect((await call("/api/member", { method: "DELETE", body: JSON.stringify({ id: await idOf(elena) }), headers: { cookie: anna, ...of(nonni) } })).status).toBe(200)
  ours = await fill(elena, undefined, "Ours", 0x11); theirs = await fill(anna, nonni, "Theirs", 0x77)
  invited = (await env.DB.prepare("SELECT hash FROM invite WHERE home = ? AND used IS NULL").bind(nonni).first<{ hash: string }>())!.hash
  device = (await env.DB.prepare("SELECT hash FROM session WHERE person = ?").bind(theirs.member).first<{ hash: string }>())!.hash
  return () => { vi.unstubAllGlobals() }
})

const edits = (h: Has) => [
  { table: "plant", id: h.plant, set: { name: "Mine now" } }, { table: "plant", id: h.binned, set: { removed: 0 } }, { table: "place", id: h.place, set: { removed: 1 } }, { table: "answer", id: h.answer, set: { undone: 1 } },
  { table: "member", id: h.member, set: { remind: 0 } }, { table: "home", id: nonni, set: { have: null } }, { table: "home", id: "home", set: { looked: "2027-04-13" } },
  // new rows on theirs, and theirs again as if they were new
  { table: "answer", id: id(), add: true, set: { plant: h.plant, kind: "watered", at: 5 } }, { table: "answer", id: h.photo, add: true, set: { plant: ours.plant, kind: "photo", at: 5 } },
  { table: "plant", id: h.plant, add: true, set: { name: "Mine now", pot: "small" } }, { table: "plant", id: id(), add: true, set: { name: "New", pot: "small", place: h.place, photo: h.photo } },
]
/** Of each route, what someone could try who knows every id of the other family. */
const tries = (): Record<string, [rest: string, body?: unknown][]> => ({
  "GET /api/me": [[""]], "GET /api/family": [[""]], "GET /api/copy": [[""]], "GET /api/due": [[""]], "GET /api/copy/": [["2027-04"], ["2027"]], "GET /api/push": [[""]],
  "GET /api/photo/": [[theirs.photo], [`${theirs.photo}?small`]],
  "PUT /api/photo/": [[id(), form(theirs.plant, 0x22)], [theirs.photo, form(ours.plant, 0x22)], [theirs.photo, form(theirs.plant, 0x22)]],
  "GET /api/portrait/": [[theirs.portrait]], "PUT /api/portrait/": [[theirs.portrait, face(0x22)], [id(), face(0x22)]], "PUT /api/picture": [["", { picture: "frog" }], ["", { picture: theirs.portrait }]],
  "POST /api/sync": [["", { since: 0, changes: [] }], ["", { since: 0, changes: edits(theirs) }]], "POST /api/changes": [["", { changes: edits(theirs) }]],
  "POST /api/invite": [["", { again: invited }]], "GET /api/invite/": [["made-up"]], "DELETE /api/invite": [["", { id: invited }]],
  "POST /api/join": [["", { invite: invited, name: "X" }]], "POST /api/family": [["", { name: "Mine", people: [theirs.member] }]], "PUT /api/family": [["", { name: "Mine" }]], "DELETE /api/family": [[""]], "POST /api/family/back": [["", { id: nonni }]], "POST /api/leave-family": [[""]],
  "DELETE /api/device": [["", { id: device }]], "DELETE /api/member": [["", { id: theirs.member }]], "DELETE /api/bin": [["", { plants: [theirs.plant, theirs.binned] }]],
  "POST /api/pin": [["", { member: theirs.member }]], "DELETE /api/push": [["", { endpoint: theirs.endpoint }]], "POST /api/push/later": [["", { endpoint: theirs.endpoint }]],
  "POST /api/passkey/remove": [["", { id: "finger-Theirs" }]], "PUT /api/town": [["", { name: "Roma", lat: 41.9, lon: 12.5, tz: "Europe/Rome" }]], "PUT /api/water": [["", { hardness: 10 }]],
})
/** Those that take nothing of a family: what they open or close is one's own, or a secret that only its holder has. */
const ALONE = ["GET /api/health", "POST /api/home", "POST /api/leave", "POST /api/pin/use", "PUT /api/push", "POST /api/passkey/new", "POST /api/passkey/save", "POST /api/passkey/ask", "POST /api/passkey/enter", "POST /api/recognise", "POST /api/town/search"]

test("every route is tried, or left out on purpose", () => {
  expect(Object.keys(routes).filter((r) => !(r in tries()) && !ALONE.includes(r))).toEqual([])
})

test("with every id of another family, nothing of it is seen or changed", async () => {
  const before = await kept(nonni, theirs.member), secrets = ["Theirs", ...[theirs.member, theirs.place, theirs.plant, theirs.binned, theirs.answer, theirs.photo, theirs.portrait], device, invited, nonni, "7777777777"]
  const said: string[] = []
  // in one's own family, and saying to be in theirs
  for (const at of [undefined, nonni]) for (const [route, all] of Object.entries(tries())) for (const [rest, body] of all) {
    const [method, path] = route.split(" ") as [string, string]
    const r = await call(path + rest, { method, ...(body === undefined ? {} : { body: body instanceof FormData ? body : JSON.stringify(body) }), headers: { cookie: elena, ...of(at) } })
    const text = new TextDecoder("latin1").decode(await r.arrayBuffer()), told = text + [...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, "0")).join("")
    // the ids that were sent come back when they are refused: they are no news
    const asked = `${rest} ${body instanceof FormData ? "" : JSON.stringify(body)}`
    for (const s of secrets) if (told.includes(s) && !asked.includes(s)) said.push(`${route} ${rest} as ${at ? "theirs" : "ours"}: ${s}`)
    if (at) expect([route, r.status === 403 || ["GET /api/me", "GET /api/push", "DELETE /api/push", "POST /api/join", "GET /api/invite/", "POST /api/family", "POST /api/family/back", "POST /api/passkey/remove", "PUT /api/portrait/", "PUT /api/picture"].includes(route)]).toEqual([route, true])
  }
  expect(said).toEqual([])
  expect(await kept(nonni, theirs.member)).toEqual(before)
})

test("a photo of another family is not there", async () => {
  expect((await call(`/api/photo/${ours.photo}`, { headers: { cookie: elena } })).status).toBe(200)
  for (const at of [undefined, nonni]) expect((await call(`/api/photo/${theirs.photo}`, { headers: { cookie: elena, ...of(at) } })).status).toBe(at ? 403 : 404)
})

test("an answer or a photo is taken only for a plant of the same family", async () => {
  const one = id(), two = id()
  await post("/api/changes", { changes: [{ table: "answer", id: one, add: true, set: { plant: theirs.plant, kind: "watered", at: 5 } }] }, elena)
  expect((await call(`/api/photo/${two}`, { method: "PUT", body: form(theirs.plant, 0x22), headers: { cookie: elena } })).status).toBe(404)
  expect((await env.DB.prepare("SELECT id FROM answer WHERE id IN (?, ?)").bind(one, two).all()).results).toEqual([])
  expect((await env.PHOTOS.prepare("SELECT id FROM photo WHERE id = ?").bind(two).all()).results).toEqual([])
})
