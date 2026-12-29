import { env } from "cloudflare:workers"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import worker from "../../server/index.ts"
import { call, HOST } from "./call.ts"
import { home, person } from "./people.ts"

const jpeg = (size: number) => new Uint8Array(size).map((_, i) => [0xff, 0xd8, 0xff][i] ?? (i * 7) % 256)
/** What Pl@ntNet was sent, played here: no test calls the real one. */
let asked: { url: URL; headers: string[]; form: FormData }[] = [], log: string[] = [], answer: () => Response | Promise<Response>
const species = (name: unknown, score: unknown, genus?: unknown, family?: unknown) => ({ score, species: { scientificNameWithoutAuthor: name, scientificName: `${String(name)} L.`, commonNames: ["Basil"], ...(genus !== undefined && { genus: { scientificNameWithoutAuthor: genus }, family: { scientificNameWithoutAuthor: family } }) }, gbif: { id: "2927096" } })
beforeEach(() => {
  asked = []; log = []; answer = () => Response.json({ bestMatch: "Ocimum basilicum L.", results: [species("Ocimum basilicum", 0.91), species("Ocimum × africanum", 0.04)], remainingIdentificationRequests: 498 })
  vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => { const r = new Request(to as string, init as RequestInit); asked.push({ url: new URL(r.url), headers: [...r.headers.keys()], form: await r.formData() }); return answer() })
  vi.spyOn(console, "warn").mockImplementation((...a: unknown[]) => { log.push(a.join(" ")) })
})
afterEach(() => { vi.restoreAllMocks() })

function form(photo: Uint8Array | string | null): FormData {
  const f = new FormData()
  if (typeof photo === "string") f.append("photo", photo)
  else if (photo) f.append("photo", new Blob([photo as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }), "Elena balcony.jpg")
  return f
}
const ask = (cookie: string, photo: Uint8Array | string | null = jpeg(250_000)) => call("/api/recognise", { method: "POST", body: form(photo), headers: { cookie } })
const said = async (r: Response) => [r.status, await r.json()]

test("a photo gives the names, and only the photo leaves", async () => {
  const elena = await home(), paolo = await person(elena, "Paolo", "young")
  expect(await said(await ask(paolo))).toEqual([200, { guesses: [{ species: "Ocimum basilicum", score: 0.91 }, { species: "Ocimum × africanum", score: 0.04 }], groups: [] }])
  const { url, headers, form: sent } = asked[0]!, image = sent.get("images") as unknown as File
  expect(url.origin + url.pathname).toBe("https://my-api.plantnet.org/v2/identify/all")
  expect(Object.fromEntries(url.searchParams)).toEqual({ "api-key": "a-key-for-the-tests", "nb-results": "10" })
  expect([...new Set(sent.keys())].sort()).toEqual(["images", "organs"])
  expect([sent.get("organs"), image.name, image.type]).toEqual(["auto", "plant.jpg", "image/jpeg"])
  expect(new Uint8Array(await image.arrayBuffer())).toEqual(jpeg(250_000))
  expect(headers.filter((k) => k !== "content-type")).toEqual([])
})

test("only for who is signed in, and only a photo", async () => {
  expect((await ask("")).status).toBe(401)
  const elena = await home()
  for (const wrong of [null, "text", new Uint8Array(200), jpeg(300_001), new Uint8Array(0)]) expect(await said(await ask(elena, wrong))).toEqual([400, { error: "photo" }])
  expect(asked).toEqual([])
})

test("no plant in it is an answer too", async () => {
  const elena = await home()
  answer = () => Response.json({ statusCode: 404, error: "Not Found", message: "Species not found" }, { status: 404 })
  expect(await said(await ask(elena))).toEqual([200, { guesses: [], groups: [] }])
})

test("plants that are alike, none of them sure, make their genus and their family surer", async () => {
  const elena = await home()
  answer = () => Response.json({ results: [species("Rosa canina", 0.12, "Rosa", "Rosaceae"), species("Rubus idaeus", 0.11, "Rubus", "Rosaceae"), species("Rosa rubiginosa", 0.1, "Rosa", "Rosaceae"), species("Hoya kerrii", 0.09, "Hoya", "Apocynaceae"), species("Rosa gallica", 0.05, "Rosa", "Rosaceae"), species("Mentha spicata", 0.02, 7, "<b>"), species("Salvia pratensis", 0.02, "Salvia pratensis", "Salvia")] })
  // the phone hears of three plants; the others count all the same
  expect(await said(await ask(elena))).toEqual([200, { guesses: [{ species: "Rosa canina", score: 0.12 }, { species: "Rubus idaeus", score: 0.11 }, { species: "Rosa rubiginosa", score: 0.1 }], groups: [{ species: "Rosa", score: 0.27 }, { species: "Rosaceae", score: 0.38 }] }])
})

test("what makes no sense is left out", async () => {
  const elena = await home()
  answer = () => Response.json({ results: [species("Ocimum basilicum", 0.5), species(7, 0.4), species("<b>", 0.4), species("Mentha", "x"), null, species("Mentha spicata", 0.3), species("Melissa officinalis", 0.2), species("Salvia rosmarinus", 0.1)] })
  expect(await said(await ask(elena))).toEqual([200, { guesses: [{ species: "Ocimum basilicum", score: 0.5 }, { species: "Mentha spicata", score: 0.3 }, { species: "Melissa officinalis", score: 0.2 }], groups: [] }])
  answer = () => Response.json({ results: "none" })
  expect(await said(await ask(elena))).toEqual([200, { guesses: [], groups: [] }])
})

test("each trouble has its own name, and the key is in none of them", async () => {
  const elena = await home()
  for (const [there, status, error] of [
    [() => new Response("Too Many Requests", { status: 429 }), 503, "names-limit"], [() => new Response("{}", { status: 401 }), 502, "names-down"], [() => new Response("no such page", { status: 404 }), 502, "names-down"],
    [() => new Response("<html>", { status: 200 }), 502, "names-down"], [() => { throw new Error("no answer from https://my-api.plantnet.org/?api-key=a-key-for-the-tests") }, 502, "names-down"],
  ] as [() => Response, number, string][]) { answer = there; expect(await said(await ask(elena))).toEqual([status, { error }]) }
  expect(log.join()).not.toContain("a-key-for-the-tests")
  expect(log.length).toBe(4)
  const before = asked.length, r = await worker.fetch(new Request(`${HOST}/api/recognise`, { method: "POST", body: form(jpeg(100)), headers: { cookie: elena } }), { ...env, PLANTNET_KEY: undefined } as never)
  expect(await said(r)).toEqual([503, { error: "no-names" }])
  expect(asked.length).toBe(before)
})
