// The screens for more than one family: which one is open, changing it, making one, and coming into one with an account.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type Device, type House, inside, openHouse, tab, tellIn } from "./house.ts"

let house: House, elena: Device
beforeAll(async () => { house = await openHouse(); elena = await house.person("Elena"); await house.person("Bruno"); await house.person("Paolo", { role: "young" }) }, 60_000)
afterAll(async () => { await house?.close() })

const at = (family: string) => ({ headers: { "x-home": family } })
const plant = (p: Page, family: string, name: string) => tellIn(p, family, add("plant", { name, pot: "small" }))
const make = async (p: Page, data: object) => ((await (await p.request.post("/api/family", { data })).json()) as { id: string }).id
const link = async (p: Page, family: string, name: string, role = "adult") => new URL(((await (await p.request.post("/api/invite", { data: { name, role }, ...at(family) })).json()) as { link: string }).link).pathname
const members = async (p: Page, family: string) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] }, ...at(family) })).json()) as { rows: { member: { id: string; name: string; removed: number }[] } }).rows.member.filter((m) => !m.removed)
/** The name above the title: a tap on it opens the list. */
const above = (p: Page, name: string) => button(p, `Le tue famiglie: ${name}`)
const list = (p: Page) => p.getByRole("dialog", { name: "Le tue famiglie" })
const listed = (p: Page) => list(p).getByRole("radio").evaluateAll((all) => all.map((r) => (r as HTMLElement).innerText.replace("\n", ", ") + (r.getAttribute("aria-checked") === "true" ? " *" : "")))
let nonni = ""

test("with one family nothing speaks of families, but for the way to make another", async () => {
  const { page } = elena
  for (const path of ["/", "/plants", "/home", "/add"]) { await page.goto(path); await page.locator("nav").waitFor(); expect(await page.getByRole("button", { name: /Le tue famiglie/ }).count(), path).toBe(0) }
  await page.goto("/family")
  await page.getByRole("heading", { name: "Famiglia", exact: true }).waitFor()
  expect(await button(page, "Modifica").count()).toBe(0)
  await button(page, "Aggiungi un'altra famiglia").click()
  await page.getByRole("heading", { name: "Un'altra famiglia" }).waitFor()
})

test("the second one asks for both names and who comes along, and opens on its first day", async () => {
  const { page, errors } = elena
  await page.goto("/family/new")
  await button(page, "Crea la famiglia").click()
  await page.getByRole("alert").getByText("Scrivi un nome, al massimo 40 lettere").waitFor()
  await page.getByLabel("Come la chiami").fill("Nonni")
  await button(page, "Crea la famiglia").click()
  // the other name is missing too, and it says so there
  expect(await page.getByLabel("E quella di adesso").getAttribute("aria-invalid")).toBe("true")
  await page.getByLabel("E quella di adesso").fill("Casa nostra")
  expect(await page.getByRole("switch").evaluateAll((all) => all.map((s) => [s.textContent, s.getAttribute("aria-checked")]))).toEqual([["Bruno", "false"], ["Paolo", "false"]])
  await page.getByRole("switch", { name: "Bruno" }).click()
  await button(page, "Crea la famiglia").click()
  await above(page, "Nonni").waitFor()
  await inside(page)
  await page.getByText("Ancora nessuna pianta").waitFor()
  nonni = (await page.evaluate(() => localStorage.getItem("open")))!
  expect((await members(page, nonni)).map((m) => m.name).sort()).toEqual(["Bruno", "Elena"])
  // from the third on, the open one has its name
  await page.goto("/family/new")
  await page.getByLabel("Come la chiami").waitFor()
  expect(await page.getByLabel("E quella di adesso").count()).toBe(0)
  expect(errors).toEqual([])
})

test("the name stands above the four titles, the list says how many wait in each, and a tap changes", async () => {
  const { page, context, errors } = elena
  await page.goto("/")
  await plant(page, "home", "Basilico"); await plant(page, nonni, "Aloe"); await plant(page, nonni, "Anturio")
  for (const name of ["Piante", "Casa", "Aggiungi", "Oggi"]) { await tab(page, name).click(); await page.getByRole("heading", { name, exact: true }).waitFor(); expect(await above(page, "Nonni").count(), name).toBe(1) }
  await page.reload()
  await page.getByText("2 piante da controllare").waitFor()
  await above(page, "Nonni").click()
  await expect.poll(() => listed(page)).toEqual(["Casa nostra, 1 pianta da controllare", "Nonni, 2 piante da controllare *"])
  // the open one only closes the list
  await list(page).getByRole("radio", { name: /Nonni/ }).click()
  await list(page).waitFor({ state: "hidden" })
  await above(page, "Nonni").click()
  await list(page).getByRole("radio", { name: /Casa nostra/ }).click()
  await above(page, "Casa nostra").waitFor()
  await page.getByText("1 pianta da controllare").waitFor()
  await above(page, "Casa nostra").click()
  await button(page, "Aggiungi un'altra famiglia").click()
  await page.waitForURL("**/family/new")
  await context.unroute("**/api/**")
  expect(errors).toEqual([])
})

test("without a network the list says what waits, and which one cannot be opened yet", async () => {
  const { page, context } = elena, suoceri = await make(page, { name: "Suoceri" })
  await page.goto(`/?family=${nonni}`); await above(page, "Nonni").waitFor()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("me")!) as { families: unknown[] }).families.length)).toBe(3)
  await context.route("**/api/**", (r) => r.abort("internetdisconnected")); await context.setOffline(true)
  await page.getByRole("button", { name: "Annaffiata, Aloe" }).click()
  await page.goto("/?family=home"); await above(page, "Casa nostra").click()
  await expect.poll(() => listed(page)).toEqual(["Casa nostra, 1 pianta da controllare *", "Nonni, Quello che hai fatto parte appena torna la rete", "Suoceri, Mai aperta qui: serve la rete"])
  expect(await list(page).getByRole("radio", { name: /Suoceri/ }).isDisabled()).toBe(true)
  await context.unroute("**/api/**"); await context.setOffline(false)
  expect((await page.request.post("/api/sync", { data: { since: 0, changes: [] }, ...at(suoceri) })).ok()).toBe(true)
})

test("its name is the title of the family's page, and an adult can change it", async () => {
  const { page } = elena
  await page.goto(`/?family=${nonni}`); await above(page, "Nonni").waitFor()
  await page.goto("/family")
  await page.getByRole("heading", { name: "Nonni", exact: true }).waitFor()
  await button(page, "Modifica").click()
  await page.getByLabel("Come si chiama").fill("I nonni")
  await button(page, "Salva").click()
  await page.getByRole("heading", { name: "I nonni", exact: true }).waitFor()
  await tab(page, "Oggi").click()
  await above(page, "I nonni").waitFor()
})

test("whoever is also in a family of others keeps their PIN and phones for themselves", async () => {
  const { page } = elena, anna = await house.device("android")
  await anna.page.goto(await link(page, nonni, "Anna")); await button(anna.page, "Entra").click(); await button(anna.page, "Continua nel browser").click(); await inside(anna.page)
  const who = (await members(page, nonni)).find((m) => m.name === "Anna")!.id
  await page.goto(`/?family=${nonni}`); await above(page, "I nonni").waitFor()
  await page.goto(`/family/${who}`)
  await button(page, "PIN per Anna").waitFor()
  await make(anna.page, { name: "Casa di Anna" })
  await page.reload()
  await page.getByText("PIN e telefoni li gestisce da sé.").waitFor()
  expect(await button(page, "PIN per Anna").count()).toBe(0)
  await button(page, "Togli dalla famiglia").click()
  await page.getByText("Non vede più questa famiglia. Quello che ha fatto resta.").waitFor()
  await button(page, "Lascia").click()
})

test("invited while in already: it asks, 'Not now' changes nothing, 'Join' opens the new one", async () => {
  const marta = (await house.person("Marta")).page, carla = (await house.person("Carla")).page, theirs = await make(carla, { name: "Suoceri di Marta" }), path = await link(carla, theirs, "Marta")
  await marta.goto(path)
  await marta.getByRole("heading", { name: "Entri anche in Suoceri di Marta?" }).waitFor()
  await marta.getByText("Carla ti ha invitato nella famiglia Suoceri di Marta.").waitFor()
  await button(marta, "Non ora").click()
  await inside(marta)
  expect((await members(carla, theirs)).map((m) => m.name)).toEqual(["Carla"])
  await marta.goto(path)
  await button(marta, "Entra").click()
  await above(marta, "Suoceri di Marta").waitFor()
  expect((await members(carla, theirs)).map((m) => m.name).sort()).toEqual(["Carla", "Marta"])
  // the same link again just opens the app, and one for a family she is in opens that one, also from another
  await marta.goto(path); await inside(marta)
  await marta.goto("/?family=home"); await above(marta, "Casa nostra").waitFor()
  await marta.goto(await link(carla, theirs, "Anna"))
  await above(marta, "Suoceri di Marta").waitFor()
})

test("'I already use Potsy' on a phone that is not in: the PIN, then the same question", async () => {
  const { page, context } = await house.device("android"), carla = (await house.person("Carla")).page, nora = (await house.person("Nora")).page, theirs = await make(carla, { name: "Vicini" })
  await page.goto(await link(carla, theirs, "Nora"))
  await page.getByText("Carla ti ha invitato nella famiglia Vicini.").waitFor()
  await button(page, "Uso già Potsy").click()
  const { pin } = (await (await nora.request.post("/api/pin", { data: {} })).json()) as { pin: string }
  await page.getByLabel("PIN di 6 cifre").fill(pin)
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Entri anche in Vicini?" }).waitFor()
  await button(page, "Entra").click()
  await above(page, "Vicini").waitFor()
  expect((await members(carla, theirs)).map((m) => m.name).sort()).toEqual(["Carla", "Nora"])
  await context.close()
})

test("when the network takes the answer away, a second tap is no second family and no error", async () => {
  const ada = await house.person("Ada"), { page } = ada, carla = (await house.person("Carla")).page
  /** The server hears it, the phone does not hear the server. */
  const lose = (path: string) => page.route(path, async (r) => { await r.fetch(); await r.abort("internetdisconnected") }, { times: 1 })
  await page.goto("/family/new"); await page.getByLabel("Come la chiami").fill("Mare")
  await lose("**/api/family"); await button(page, "Crea la famiglia").click()
  await page.getByRole("alert").getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await button(page, "Crea la famiglia").click(); await above(page, "Mare").waitFor()
  await page.goto(await link(carla, await make(carla, { name: "Monti" }), "Ada"))
  await lose("**/api/join"); await button(page, "Entra").click()
  await page.getByRole("alert").getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await button(page, "Entra").click(); await above(page, "Monti").waitFor(); await above(page, "Monti").click()
  await expect.poll(async () => (await listed(page)).map((f) => f.split(",")[0])).toEqual(["Casa nostra", "Mare", "Monti"])
})

test("the settings say whose reminders they are", async () => {
  const { page } = elena
  await page.goto(`/?family=${nonni}`); await above(page, "I nonni").waitFor()
  await page.goto("/settings")
  await page.getByRole("heading", { name: "Avvisi: I nonni" }).waitFor()
  await page.getByText("Ogni famiglia ha i suoi. Il messaggio dice sempre di quale parla.").waitFor()
})

test("on a computer the name stands in the bar at the top, on every screen", async () => {
  const { page } = await house.person("Elena", { kind: "computer" })
  for (const path of ["/", "/plants", "/home", "/family", "/settings"]) {
    await page.goto(path)
    await page.locator("nav").getByRole("button", { name: "Le tue famiglie: Casa nostra" }).waitFor()
    expect(await page.getByRole("button", { name: /Le tue famiglie/ }).count(), path).toBe(1)
  }
  await page.locator("nav").getByRole("button").click()
  await list(page).getByRole("radio", { name: /I nonni/ }).click()
  await page.locator("nav").getByRole("button", { name: "Le tue famiglie: I nonni" }).waitFor()
})
