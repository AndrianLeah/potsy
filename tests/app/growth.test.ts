// How a plant grows: a photo a month, all of them one after the other, and one taken away for good.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Answer, Plant } from "../../shared/types.ts"
import { add, type House, look, openHouse, picture, sent, tell } from "./house.ts"

const DAY = 86_400_000, june = (year: number) => Date.UTC(year, 5, 14, 8), year = new Date().getUTCFullYear(), NOW = june(year) < Date.now() ? june(year) : june(year - 1)
let house: House, elena: Page, ugo: Page
const fig = crypto.randomUUID(), mint = crypto.randomUUID()
const rows = async (page = elena) => ((await (await page.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { answer: Answer[]; plant: Plant[] } }).rows
const photos = async () => (await rows()).answer.filter((a) => a.kind === "photo").sort((a, b) => a.at - b.at)
const settle = async (page: Page) => { await sent(page); await page.waitForTimeout(600) }
const day = async (page: Page, at: number, path: string) => { await page.clock.setSystemTime(at); await page.goto(path); await page.waitForTimeout(700) }
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; ugo = (await house.person("Ugo", { role: "young" })).page
  await tell(elena, add("plant", { name: "Ficus", pot: "medium", type: "tropical" }, fig), add("plant", { name: "Menta", pot: "small", type: "herb" }, mint)); await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

test("the photo of the month: taken from there, taken back, and next month it is time again", async () => {
  await day(elena, NOW - 40 * DAY, "/month")
  const group = elena.locator("section").filter({ has: elena.getByRole("heading", { name: "Foto del mese" }) }), take = group.getByRole("button", { name: "Scatta, Ficus" })
  const shoot = async (colour: string) => { const chooser = elena.waitForEvent("filechooser"); await take.click(); await (await chooser).setFiles(await picture(elena, colour)); await group.getByRole("button", { name: "Annulla, Ficus" }).waitFor() }
  await shoot("#a33"); await settle(elena)
  await group.getByRole("button", { name: "Annulla, Ficus" }).click(); await take.waitFor(); await settle(elena)
  expect((await rows()).plant.find((p) => p.id === fig)!.photo).toBeNull()
  await shoot("#3a3"); await settle(elena)
  const [gone, kept] = await photos()
  expect([gone!.undone, kept!.undone, (await rows()).plant.find((p) => p.id === fig)!.photo]).toEqual([1, 0, kept!.id])
  await day(elena, NOW, "/month"); await take.waitFor()
  await look(ugo); await day(ugo, NOW, `/plant/${fig}`)
  await ugo.locator(".row", { hasText: "Com'è cresciuta" }).getByText("1 foto").click(); await ugo.waitForURL("**/photos")
})

test("a new photo stands in front, the one before stays; they follow each other from the first", async () => {
  const chooser = ugo.waitForEvent("filechooser"); await ugo.getByRole("button", { name: "Nuova foto" }).click(); await (await chooser).setFiles(await picture(ugo, "#33a"))
  await ugo.locator(".all button").nth(1).waitFor(); await settle(ugo)
  const [, , second] = await photos(); expect((await rows()).plant.find((p) => p.id === fig)!.photo).toBe(second!.id)
  await ugo.getByText(/14 giugno.*, Ugo$/).waitFor()
  const seen = await ugo.evaluate(async () => {
    const out: string[] = [], img = () => document.querySelector<HTMLImageElement>(".photo.large img")?.src ?? ""
    ;[...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "Guardala crescere")!.click()
    for (const until = performance.now() + 2600; performance.now() < until;) { const is = img(); if (is && out.at(-1) !== is) out.push(is); await new Promise((r) => setTimeout(r, 30)) }
    return out
  })
  // the last, which was there, then the first and the last again
  expect([seen.length, new Set(seen).size]).toEqual([3, 2])
  await ugo.locator(".all button").nth(1).click(); await ugo.getByText(/5 maggio.*, Elena$/).waitFor()
  // the photo of someone else is not theirs to take away
  expect(await ugo.getByRole("button", { name: "Togli questa foto" }).count()).toBe(0)
})

test("taken away it is gone from everywhere, and the one before stands in front again", async () => {
  await day(elena, NOW, `/plant/${fig}/photos`)
  const ask = elena.getByRole("dialog", { name: "Togliere questa foto?" })
  // asked while they follow each other: it is about the one that was there, and stays about that
  await elena.getByRole("button", { name: "Guardala crescere" }).click(); await elena.getByRole("status").getByText(/5 maggio/).waitFor()
  await elena.getByRole("button", { name: "Togli questa foto" }).click(); await elena.waitForTimeout(1500)
  await ask.getByText(/5 maggio/).waitFor(); await ask.getByRole("button", { name: "Lascia" }).click(); await ask.waitFor({ state: "detached" })
  await elena.locator(".all button").first().click()
  await elena.getByRole("button", { name: "Togli questa foto" }).click(); await ask.getByText(/14 giugno/).waitFor()
  await ask.getByText("Sparisce per sempre, anche dal backup.").waitFor(); await elena.waitForTimeout(600)
  await ask.getByRole("button", { name: "Togli", exact: true }).click(); await ask.waitFor({ state: "detached" })
  expect(await elena.locator(".all button").count()).toBe(0); await settle(elena)
  const [, first, second] = await photos()
  expect([first!.undone, second!.undone, (await rows()).plant.find((p) => p.id === fig)!.photo]).toEqual([0, 1, first!.id])
  // nothing of it stays on this phone, nor on the one that took it once it hears of it
  const left = (page: Page) => page.evaluate(async (id) => (await (await caches.open("photos")).keys()).filter((r) => r.url.includes(id)).length, second!.id)
  expect([await left(elena), await left(ugo) > 0]).toEqual([0, true])
  await look(ugo); await expect.poll(() => left(ugo)).toBe(0)
  await elena.goto(`/plant/${fig}`); await elena.locator(".row", { hasText: "1 foto" }).waitFor()
})

/** A photo that is already on the server, with what it is of. */
async function kept(plant: string, at: number, colour: string, note?: string): Promise<string> {
  const id = crypto.randomUUID(), jpeg = { ...(await picture(elena, colour)) }
  await tell(elena, add("answer", { plant, kind: "photo", at, ...(note && { note }) }, id))
  expect((await elena.request.put(`/api/photo/${id}`, { multipart: { plant, at: String(at), small: jpeg, full: jpeg } })).status()).toBe(200)
  return id
}

test("the photo of a problem never stands for the plant, nor for the photo of the month", async () => {
  const basil = crypto.randomUUID(), born = add("plant", { name: "Basilico", pot: "small", type: "herb" }, basil)
  await tell(elena, born); const own = await kept(basil, NOW - 40 * DAY, "#282"), close = await kept(basil, NOW - DAY, "#a52", "mites")
  await tell(elena, { table: "plant", id: basil, set: { photo: own } }); await look(elena)
  await day(elena, NOW, "/month"); await elena.getByRole("button", { name: "Scatta, Basilico" }).waitFor()
  await day(elena, NOW, `/plant/${basil}/photos`); await elena.locator(".all button").nth(1).click()
  await elena.getByRole("button", { name: "Togli questa foto" }).click(); await elena.waitForTimeout(600)
  await elena.getByRole("dialog").getByRole("button", { name: "Togli", exact: true }).click(); await settle(elena)
  const now = await rows()
  expect([now.plant.find((p) => p.id === basil)!.photo, now.answer.find((a) => a.id === own)!.undone, now.answer.find((a) => a.id === close)!.undone]).toEqual([null, 1, 0])
})

test("the photo of a problem says what it is of, and is not part of how the plant grew", async () => {
  const sage = crypto.randomUUID(); await tell(elena, add("plant", { name: "Salvia", pot: "small", type: "herb" }, sage))
  for (const [days, colour, note] of [[60, "#282", undefined], [30, "#4a4", undefined], [1, "#a52", "mites"]] as const) await kept(sage, NOW - days * DAY, colour, note)
  await look(elena); await day(elena, NOW, `/plant/${sage}/photos`)
  await elena.getByRole("status").getByText("13 giugno, ragnetto rosso", { exact: true }).waitFor()
  expect(await elena.locator(".all button").count()).toBe(3)
  await elena.getByRole("button", { name: "Guardala crescere" }).click()
  const seen = new Set<string>(); for (let i = 0; i < 24; i++) { seen.add((await elena.getByRole("status").textContent())!); await elena.waitForTimeout(100) }
  // the one that was there when it began, and then only its own
  expect([...seen].slice(-2).every((s) => s.endsWith("Elena"))).toBe(true); expect((await elena.getByRole("status").textContent())!).toMatch(/Elena$/)
})
