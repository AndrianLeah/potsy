// Which family opens on this phone: only one it knows something of, and never at the price of what was just done in another.
import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { breakNow, fragile, noted } from "./fragile.ts"
import { add, button, cut, type House, inside, kept, openHouse, picture, rejoin, tab, tell, tellIn } from "./house.ts"

let house: House, elena: Page
const id = () => crypto.randomUUID(), at = (family: string) => ({ headers: { "x-home": family } }), basilico = id()
const above = (p: Page, name: string) => button(p, `Le tue famiglie: ${name}`), title = (p: Page, name: string) => p.getByText(name, { exact: true })
const KEEP_OPEN = "Non chiudere l'app: il telefono non riesce a salvare"
const rows = async (family: string) => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] }, ...at(family) })).json()) as { rows: Record<"answer" | "member", { id: string; name: string; plant: string; kind: string; member: string }[]> }).rows
/** One more family with a plant, and these people of the first one. */
async function made(name: string, plant: string, ...with_: string[]): Promise<string> {
  const people = (await rows("home")).member.filter((m) => with_.includes(m.name)).map((m) => m.id)
  const family = ((await (await elena.request.post("/api/family", { data: { name, people, first: "Casa nostra" } })).json()) as { id: string }).id
  await tellIn(elena, family, add("plant", { name: plant, pot: "small" }))
  return family
}
const invite = async (family: string, name: string) => new URL(((await (await elena.request.post("/api/invite", { data: { name, role: "adult" }, ...at(family) })).json()) as { link: string }).link).pathname
const remembered = (p: Page) => p.evaluate(() => [localStorage.getItem("open"), ...(JSON.parse(localStorage.getItem("copies")!) as string[])])
/** Both have been open on this phone, the first one last. */
async function both(p: Page, family: string, plant: string): Promise<void> {
  await p.goto(`/?family=${family}`); await title(p, plant).waitFor()
  await p.goto("/?family=home"); await title(p, "Basilico").waitFor()
  await p.evaluate(async () => { await navigator.serviceWorker.ready })
}
const choose = async (p: Page, name: string) => { await p.getByRole("dialog").getByRole("radio", { name }).click() }
const doneBy = async (name: string) => { const { answer, member } = await rows("home"), who = member.find((m) => m.name === name)!.id; return answer.filter((a) => a.member === who).map((a) => a.kind) }

/** The server hears this one request, and with its answer the network goes. */
async function last(context: BrowserContext, path: string): Promise<void> {
  let gone = false
  await context.route("**/api/**", async (r) => {
    if (gone) return r.abort("internetdisconnected")
    if (!new URL(r.request().url()).pathname.startsWith(path)) return r.fallback()
    const response = await r.fetch()
    gone = true; await context.setOffline(true)
    await r.fulfill({ response })
  })
}

beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page; await tell(elena, add("plant", { name: "Basilico", pot: "small" }, basilico)) }, 60_000)
afterAll(async () => { await house?.close() })

test("no change of family while what was done is neither on the phone nor with the server", async () => {
  const { page, context } = await fragile(house, "Marta"), nonni = await made("Nonni", "Aloe", "Marta")
  await both(page, nonni, "Aloe")
  await cut(context); await breakNow(page, "write")
  await button(page, "Annaffiata, Basilico").click()
  await above(page, "Casa nostra").click(); await choose(page, "Nonni")
  await page.getByRole("dialog").getByRole("alert").getByText(KEEP_OPEN).waitFor()
  // with a network it leaves, and then the family changes
  await rejoin(context); await choose(page, "Nonni")
  await title(page, "Aloe").waitFor()
  expect(await doneBy("Marta")).toEqual(["watered"])
  await context.close()
})

test("the same while the phone is still trying to write it; once it is written the family changes, also without a network", async () => {
  const { page, context } = await fragile(house, "Bruno"), lago = await made("Lago", "Salvia", "Bruno")
  await tell(elena, add("plant", { name: "Cedro", pot: "small" }))
  await both(page, lago, "Salvia")
  await cut(context); await breakNow(page, "hang")
  await above(page, "Casa nostra").click(); await page.getByRole("dialog").getByRole("radio", { name: "Lago" }).waitFor()
  await page.evaluate(() => { document.querySelector<HTMLElement>('[aria-label="Annaffiata, Cedro"]')!.click(); document.querySelector<HTMLElement>("dialog [role=radio][aria-checked=false]")!.click() })
  await page.getByRole("dialog").getByRole("alert").getByText(KEEP_OPEN).waitFor({ timeout: 15_000 })
  // the last try hangs for 3 seconds more
  await breakNow(page, ""); await page.waitForTimeout(3200); await choose(page, "Lago")
  await title(page, "Salvia").waitFor()
  expect((await kept(page)).waiting).toBe(1)
  await rejoin(context); await page.goto("/")
  await expect.poll(() => doneBy("Bruno")).toEqual(["watered"])
  await context.close()
}, 40_000)

test("what left while nothing could be written does not go again from the other family", async () => {
  const { page, context } = await fragile(house, "Rita"), baia = await made("Baia", "Mirto", "Rita"), plant = id()
  await tell(elena, add("plant", { name: "Lentisco", pot: "small" }, plant))
  const called = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: { id: string; name: string }[] } }).rows.plant.find((p) => p.id === plant)!.name
  await both(page, baia, "Mirto")
  await page.goto(`/plant/${plant}/edit`); await page.getByLabel("Nome della pianta").waitFor(); await cut(context)
  await page.getByLabel("Nome della pianta").fill("Lentisco uno"); await button(page, "Salva").click(); await page.getByRole("heading", { name: "Lentisco uno" }).waitFor()
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await breakNow(page, "write"); await rejoin(context); await noted(page); await expect.poll(called).toBe("Lentisco uno")
  await tell(elena, { table: "plant", id: plant, set: { name: "Lentisco due" } })
  await tab(page, "Oggi").click(); await above(page, "Casa nostra").click(); await choose(page, "Baia"); await title(page, "Mirto").waitFor()
  await expect.poll(async () => (await kept(page)).waiting).toBe(0)
  expect([await called(), await page.evaluate(() => localStorage.getItem("left"))]).toEqual(["Lentisco due", null])
  await context.close()
}, 40_000)

test("nor does what the other family sends by itself, when it cannot write down that it has", async () => {
  const { page, context } = await fragile(house, "Tea"), foce = await made("Foce", "Tuia", "Tea"), plant = id()
  await tell(elena, add("plant", { name: "Ligustro", pot: "small" }, plant))
  const called = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: { id: string; name: string }[] } }).rows.plant.find((p) => p.id === plant)!.name
  await both(page, foce, "Tuia")
  await page.goto(`/plant/${plant}/edit`); await page.getByLabel("Nome della pianta").waitFor(); await cut(context)
  await page.getByLabel("Nome della pianta").fill("Ligustro uno"); await button(page, "Salva").click(); await page.getByRole("heading", { name: "Ligustro uno" }).waitFor()
  await tab(page, "Oggi").click(); await above(page, "Casa nostra").click(); await choose(page, "Foce"); await title(page, "Tuia").waitFor()
  await breakNow(page, "write"); await rejoin(context); await noted(page); await expect.poll(called).toBe("Ligustro uno")
  await tell(elena, { table: "plant", id: plant, set: { name: "Ligustro due" } })
  for (let n = 0; n < 3; n++) { await page.evaluate(() => dispatchEvent(new Event("online"))); await page.waitForTimeout(400) }
  expect([await called(), (await kept(page)).waiting]).toEqual(["Ligustro due", 1])
  await breakNow(page, "")
  await expect.poll(async () => { await page.evaluate(() => dispatchEvent(new Event("online"))); return (await kept(page)).waiting }).toBe(0)
  expect([await called(), await page.evaluate(() => localStorage.getItem("left"))]).toEqual(["Ligustro due", null])
  await context.close()
}, 40_000)

test("nor while a photo is only in memory", async () => {
  const { page, context } = await house.person("Anna"), mare = await made("Mare", "Timo", "Anna")
  await context.addInitScript(() => { Cache.prototype.put = () => Promise.reject(new DOMException("full", "QuotaExceededError")) })
  await both(page, mare, "Timo")
  await page.goto(`/plant/${basilico}`); await cut(context)
  await page.locator("input[type=file]").setInputFiles(await picture(page)); await page.locator(".photo.large img").waitFor()
  await tab(page, "Oggi").click(); await above(page, "Casa nostra").click(); await choose(page, "Mare")
  await page.getByRole("dialog").getByRole("alert").getByText(KEEP_OPEN).waitFor()
  await rejoin(context); await choose(page, "Mare")
  await title(page, "Timo").waitFor()
  const [photo] = (await rows("home")).answer.filter((a) => a.plant === basilico && a.kind === "photo")
  expect((await elena.request.get(`/api/photo/${photo!.id}`)).status()).toBe(200)
  await context.close()
})

test("an old message of a family one has left, tapped without a network, opens one of theirs", async () => {
  const { page, context } = await house.person("Nora"), monte = await made("Monte", "Rosa", "Nora")
  await both(page, monte, "Rosa")
  await page.request.post("/api/leave-family", { data: {}, ...at(monte) })
  await page.goto("/"); await expect.poll(() => remembered(page)).toEqual(["home", "home"])
  await cut(context)
  await page.goto(`/?family=${monte}`)
  await title(page, "Basilico").waitFor()
  expect(await remembered(page)).toEqual(["home", "home"])
  // and where it was already remembered
  await page.evaluate((monte) => { localStorage.setItem("open", monte); sessionStorage.setItem("open", monte) }, monte)
  await page.goto("/"); await title(page, "Basilico").waitFor()
  expect(await remembered(page)).toEqual(["home", "home"])
  // the same message, with the app open: nothing moves
  const tapped = (family: string) => page.evaluate((family) => { Object.assign(window, { still: true }); navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { family } })) }, family)
  await page.goto("/plants"); await page.locator("nav").waitFor(); await tapped(monte)
  await inside(page)
  expect([await page.evaluate(() => "still" in window), await remembered(page)]).toEqual([true, ["home", "home"]])
  // one they joined on another phone: the server says so
  await rejoin(context)
  const isola = await made("Isola", "Edera", "Nora")
  await tapped(isola)
  await title(page, "Edera").waitFor()
  await context.close()
}, 40_000)

test("nor does one of a family in the bin: what waits there stays, and one's own opens", async () => {
  const { page, context } = await house.person("Dario"), riva = await made("Riva", "Ginepro", "Dario")
  await both(page, riva, "Ginepro")
  await elena.request.delete("/api/family", at(riva))
  await page.goto("/"); await expect.poll(() => page.evaluate((riva) => (JSON.parse(localStorage.getItem("me")!) as { families: { id: string; removed: number }[] }).families.some((f) => f.id === riva && f.removed > 0), riva)).toBe(true)
  await cut(context)
  await page.goto(`/?family=${riva}`)
  await title(page, "Basilico").waitFor()
  expect((await remembered(page))[0]).toBe("home")
  expect((await remembered(page)).slice(1).sort()).toEqual(["home", riva].sort())
  await context.close()
})

test("an invitation is there also when the family open on this phone has gone since", async () => {
  const { page, context } = await house.person("Vera"), monte = await made("Colle", "Rosa", "Vera"), isola = await made("Porto", "Edera")
  await both(page, monte, "Rosa")
  await page.goto(`/?family=${monte}`); await title(page, "Rosa").waitFor()
  await elena.request.delete("/api/family", at(monte))
  await page.goto(await invite(isola, "Vera"))
  await title(page, "Entri anche in Porto?").waitFor()
  await button(page, "Entra").click(); await title(page, "Edera").waitFor()
  await context.close()
})

test("a family just joined, or just made, opens also if the network goes right then", async () => {
  const { page, context } = await house.person("Luca"), valle = await made("Valle", "Menta")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.goto(await invite(valle, "Luca")); await title(page, "Entri anche in Valle?").waitFor()
  await last(context, "/api/join"); await button(page, "Entra").click()
  await above(page, "Valle").waitFor()
  await page.goto("/"); await above(page, "Valle").waitFor()
  expect((await remembered(page))[0]).toBe(valle)
  await rejoin(context); await page.goto("/"); await title(page, "Menta").waitFor()
  await page.goto("/family/new"); await page.getByLabel("Come la chiami").fill("Bosco"); await last(context, "/api/family"); await button(page, "Crea la famiglia").click()
  await above(page, "Bosco").waitFor()
  await page.goto("/"); await above(page, "Bosco").waitFor()
  await context.close()
}, 40_000)

test("with a used link of a family joined on another phone, that family opens also if the network goes right then", async () => {
  const { page, context } = await house.person("Carlo"), costa = await made("Costa", "Lavanda"), other = await house.person("Carlo"), link = await invite(costa, "Carlo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await other.page.goto(link); await button(other.page, "Entra").click(); await title(other.page, "Lavanda").waitFor()
  // the list does not get here in time
  await context.route("**/api/me", (r) => r.abort("internetdisconnected")); await last(context, "/api/invite/")
  await page.goto(link)
  await above(page, "Costa").waitFor()
  await other.context.close(); await context.close()
})

test("a message of a family that was never open on this phone, tapped without a network: the one that is here stays", async () => {
  const { page, context } = await house.person("Pina"), golfo = await made("Golfo", "Cappero", "Pina")
  await page.goto("/"); await title(page, "Basilico").waitFor()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate((id) => localStorage.getItem("me")!.includes(id), golfo)).toBe(true)
  await cut(context)
  // the app is closed
  await page.goto(`/?family=${golfo}`); await title(page, "Basilico").waitFor()
  expect(await remembered(page)).toEqual(["home", "home"])
  // and open
  await page.evaluate((family) => { Object.assign(window, { still: true }); navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { family } })) }, golfo)
  await inside(page)
  expect([await page.evaluate(() => "still" in window), await remembered(page)]).toEqual([true, ["home", "home"]])
  // with a network it opens
  await rejoin(context); await page.goto(`/?family=${golfo}`); await title(page, "Cappero").waitFor()
  await context.close()
})

test("the same message while nothing answers, and the app closed again: from its icon the one that is here opens", async () => {
  const { page, context } = await house.person("Lina"), delta = await made("Delta", "Papiro", "Lina")
  await page.goto("/"); await title(page, "Basilico").waitFor()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate((id) => localStorage.getItem("me")!.includes(id), delta)).toBe(true)
  // too weak for an answer
  await context.route("**/api/**", () => {})
  await page.goto(`/?family=${delta}`); await page.locator("nav").waitFor(); await page.waitForTimeout(500); await page.close()
  await cut(context)
  const again = await context.newPage(); await again.goto("/"); await title(again, "Basilico").waitFor()
  expect((await remembered(again))[0]).toBe("home")
  await context.close()
})
