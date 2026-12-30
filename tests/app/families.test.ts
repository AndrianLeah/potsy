// More than one family on the same phone: each with its own copy, and nothing goes to the wrong one.
import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, kept, look, openHouse, picture, sent, tab, tell, tellIn } from "./house.ts"

let house: House, elena: Page, context: BrowserContext, nonni: string
const id = () => crypto.randomUUID(), basilico = id(), aloe = id(), DB = (family: string) => `potsy-${family.replaceAll("-", "").slice(0, 24)}`
const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const open = async (p: Page, family: string) => { await p.goto(`/?family=${family}`); await p.locator("nav").waitFor() }
const names = (p: Page) => p.evaluate(async () => [...(await indexedDB.databases()).map((d) => d.name!), ...(await caches.keys()).filter((k) => !k.startsWith("app-"))].sort())
/** What the server holds of a family, for someone who is in it. */
const all = async (p: Page, family: string) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] }, headers: { "x-home": family } })).json()) as { rows: Record<"plant" | "answer" | "member", { id: string; name: string; plant: string; kind: string; member: string }[]> }).rows
/** What the server knows was done to one plant of the second family, and by whom. */
const doneTo = async (plant: string) => { const { answer, member } = await all(elena, nonni); return answer.filter((a) => a.plant === plant).map((a) => `${a.kind}, ${member.find((m) => m.id === a.member)?.name}`) }
const made = async (p: Page, name: string, more: object = {}) => ((await (await p.request.post("/api/family", { data: { name, ...more } })).json()) as { id: string }).id
/** Without a network. After a change of page Chrome lets a request through now and then, so the server is out of reach as well. */
const cut = async (c: BrowserContext) => { await c.route("**/api/**", (r) => r.abort("internetdisconnected")); await c.setOffline(true) }
const join = async (c: BrowserContext) => { await c.unroute("**/api/**"); await c.setOffline(false) }
/** Someone new, in this family alone or in the first one too. */
async function into(family: string, name: string, first = false): Promise<Awaited<ReturnType<House["person"]>>> {
  const d = first ? await house.person(name) : await house.device("android"), r = await elena.request.post("/api/invite", { data: { name, role: "adult" }, headers: { "x-home": family } })
  await d.page.request.post("/api/join", { data: { invite: ((await r.json()) as { link: string }).link.split("/").at(-1), name, device: "Android", lang: "it" } })
  return d
}

/** One more in the second family that nobody has looked at today. */
async function fresh(name: string): Promise<string> { const key = id(); await tellIn(elena, nonni, add("plant", { name, pot: "small" }, key)); return key }

beforeAll(async () => {
  house = await openHouse(); const d = await house.person("Elena"); elena = d.page; context = d.context
  nonni = await made(elena, "Nonni", { first: "Casa nostra" })
  await tell(elena, add("plant", { name: "Basilico", pot: "small" }, basilico)); await tellIn(elena, nonni, add("plant", { name: "Aloe", pot: "small" }, aloe))
  await look(elena)
  await elena.evaluate(async () => { await navigator.serviceWorker.ready })
}, 60_000)
afterAll(async () => { await house?.close() })

test("each family has its own copy: it opens again where it was, also without a network", async () => {
  await row(elena, "Basilico").waitFor()
  await open(elena, nonni)
  await row(elena, "Aloe").waitFor()
  expect(await row(elena, "Basilico").count()).toBe(0)
  expect(new URL(elena.url()).search).toBe("")
  await cut(context)
  await elena.goto("/plants")
  await row(elena, "Aloe").waitFor()
  await open(elena, "home")
  await row(elena, "Basilico").waitFor()
  expect(await row(elena, "Aloe").count()).toBe(0)
  await join(context)
  expect([await kept(elena), await kept(elena, DB(nonni))].map((k) => k.plant)).toEqual([1, 1])
})

test("what was done without a network in a family that is no longer open leaves too: answers and photos", async () => {
  await open(elena, nonni)
  await cut(context)
  await row(elena, "Aloe").click()
  await elena.locator("input[type=file]").setInputFiles(await picture(elena))
  await elena.locator(".photo.large img").waitFor()
  await button(elena, "Annaffiata").click()
  await button(elena, "Annulla").waitFor()
  await open(elena, "home")
  await row(elena, "Basilico").waitFor()
  await join(context)
  await expect.poll(async () => (await all(elena, nonni)).answer.map((a) => a.kind).sort()).toEqual(["photo", "watered"])
  const photo = (await all(elena, nonni)).answer.find((a) => a.kind === "photo")!.id
  await expect.poll(async () => (await elena.request.get(`/api/photo/${photo}`, { headers: { "x-home": nonni } })).status()).toBe(200)
  expect((await all(elena, "home")).answer).toEqual([])
  await expect.poll(async () => (await kept(elena, DB(nonni))).waiting).toBe(0)
})

test("a photo that the server cannot place does not hold up the one after it", async () => {
  await open(elena, "home")
  const lost = id(), photograph = async (colour: string, key: string) => { await elena.goto(`/plant/${key}`); await elena.locator("input[type=file]").setInputFiles(await picture(elena, colour)); await elena.locator(".photo.large img").waitFor() }
  await tell(elena, add("plant", { name: "Timo", pot: "small" }, lost)); await look(elena)
  await cut(context)
  await photograph("#a33", lost); await photograph("#3a3", basilico)
  const first = await elena.evaluate(() => (JSON.parse(localStorage.getItem("photos")!) as { id: string }[])[0]!.id)
  await context.route(`**/api/photo/${first}`, (r) => r.fulfill({ status: 404, json: { error: "unknown" } }))
  await join(context)
  await expect.poll(() => elena.evaluate(() => localStorage.getItem("photos"))).toBe("[]")
  await context.unroute(`**/api/photo/${first}`)
  await tell(elena, { table: "plant", id: lost, set: { removed: 1 } })
})

test("two windows with two families: each answer goes to its own", async () => {
  const other = await context.newPage(), felce = await fresh("Felce")
  await open(elena, nonni); await open(other, "home")
  await row(elena, "Felce").click(); await button(elena, "Ancora umida").click(); await sent(elena, DB(nonni))
  await row(other, "Basilico").click(); await button(other, "Annaffiata").click(); await sent(other)
  expect((await all(elena, nonni)).answer.filter((a) => a.plant === felce).map((a) => a.kind)).toEqual(["moist"])
  expect((await all(elena, "home")).answer.filter((a) => a.plant === basilico).map((a) => a.kind).sort()).toEqual(["photo", "watered"])
  await other.close()
})

test("someone who is only in the second family opens that one, from the first time", async () => {
  const { page, errors } = await into(nonni, "Marta")
  await page.goto("/")
  await row(page, "Aloe").waitFor()
  expect(await row(page, "Basilico").count()).toBe(0)
  await tab(page, "Piante").click()
  await row(page, "Aloe").waitFor()
  expect(errors).toEqual([])
})

test("out of a family: its copy leaves the phone, and another of one's families opens", async () => {
  const { page } = await into(nonni, "Bruno", true)
  await open(page, nonni)
  await row(page, "Aloe").waitFor()
  expect(await names(page)).toContain(DB(nonni))
  const bruno = (await all(elena, nonni)).member.find((m) => m.name === "Bruno")!.id
  expect((await elena.request.delete("/api/member", { data: { id: bruno }, headers: { "x-home": nonni } })).status()).toBe(200)
  await look(page)
  await row(page, "Basilico").waitFor()
  await expect.poll(() => names(page)).not.toContain(DB(nonni))
  expect(await row(page, "Aloe").count()).toBe(0)
})

test("someone else signs in on the same phone: what waited there does not go in their name, and no copy stays", async () => {
  const edera = await fresh("Edera")
  const { page, context } = await into(nonni, "Sara", true), ugo = await into(nonni, "Ugo", true)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await open(page, nonni); await row(page, "Edera").waitFor()
  await cut(context)
  await row(page, "Edera").click(); await button(page, "Annaffiata").click(); await button(page, "Annulla").waitFor()
  await open(page, "home")
  expect(await doneTo(edera)).toEqual([])
  await context.clearCookies(); await context.addCookies(await ugo.context.cookies())
  await join(context)
  await page.goto("/")
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("me") ?? "null") as { name: string } | null)?.name)).toBe("Ugo")
  await expect.poll(() => names(page)).not.toContain(DB(nonni))
  await look(page)
  expect(await doneTo(edera)).toEqual([])
})

test("signing out sends what waits in every family, and leaves nothing of any", async () => {
  const menta = await fresh("Menta")
  const { page, context } = await into(nonni, "Ivo", true)
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await open(page, nonni); await row(page, "Menta").waitFor()
  await cut(context)
  await row(page, "Menta").click(); await button(page, "Annaffiata").click(); await button(page, "Annulla").waitFor()
  await open(page, "home"); await page.goto("/settings")
  expect(await doneTo(menta)).toEqual([])
  // not while the server cannot be reached: it would be lost
  await button(page, "Esci").click()
  await page.getByText(/rete/).first().waitFor()
  await join(context)
  await page.goto("/settings")
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
  expect(await doneTo(menta)).toEqual(["watered, Ivo"])
  await expect.poll(() => names(page)).not.toContain(DB(nonni))
  expect((await kept(page)).plant).toBe(0)
})

test("signing out says so first when plants are half added in a family that is not open", async () => {
  const { page } = await into(nonni, "Pia", true)
  await open(page, nonni); await page.goto("/add")
  await page.locator("input[type=file][multiple]").setInputFiles(await picture(page))
  await page.getByLabel("Nome della pianta").fill("Da finire")
  await open(page, "home"); await page.goto("/settings")
  await button(page, "Esci").click()
  await page.getByRole("alert").getByText("Se esci si perde: 1 pianta da finire. Tocca ancora per uscire.").waitFor()
  expect(new URL(page.url()).pathname).toBe("/settings")
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
})

test("a message answers for its own family, and a tap on it opens that one", async () => {
  await open(elena, "home")
  const [worker] = context.serviceWorkers(), asked = context.waitForEvent("request", (r) => r.url().endsWith("/api/changes"))
  const event = (action: string) => worker!.evaluate(({ action, family, plant }) => {
    const e = new Event("notificationclick") as Event & Record<string, unknown>, notification = { close() {}, title: "x", body: "", lang: "it", data: { family, plants: [plant], sent: Date.now() } }
    const work: Promise<unknown>[] = []
    Object.assign(e, { action, notification, waitUntil: (p: Promise<unknown>) => work.push(p) })
    self.dispatchEvent(e)
    return Promise.all(work).then(() => {}, () => {})
  }, { action, family: nonni, plant: aloe })
  const before = (await all(elena, nonni)).answer.length
  await event("all")
  expect(await (await asked).headerValue("x-home")).toBe(nonni)
  await expect.poll(async () => (await all(elena, nonni)).answer.length).toBe(before + 1)
  await fresh("Salvia")
  expect(await row(elena, "Basilico").or(elena.getByText("Basilico", { exact: true })).count()).toBeGreaterThan(0)
  await event("")
  await row(elena, "Salvia").waitFor()
})
