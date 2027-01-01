// Out of this phone: when the server decides it, when the person does, and nobody by mistake of someone else.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { breakAt, fragile } from "./fragile.ts"
import { add, button, cut, DB, type Device, type House, inside, kept, openHouse, picture, rejoin, tell, tellIn } from "./house.ts"

let house: House, elena: Page, bruno: Page
const id = () => crypto.randomUUID(), basilico = id(), at = (family: string) => ({ headers: { "x-home": family } })
const ask = async <T>(p: Page, path: string, data: object, family = "home"): Promise<T> => { const r = await p.request.post(path, { data, ...at(family) }); if (!r.ok()) throw new Error(`${path}: ${await r.text()}`); return (await r.json()) as T }
const idOf = async (p: Page) => ((await (await p.request.get("/api/me")).json()) as { id: string }).id, isIn = async (p: Page) => (await p.request.get("/api/me")).ok()
const made = async (p: Page, name: string, people: string[] = []) => (await ask<{ id: string }>(p, "/api/family", { name, people, first: "Casa nostra" })).id
const water = (p: Page, name: string) => button(p, `Annaffiata, ${name}`)
/** Someone whose only phone came in with a PIN that this person made. */
async function lent(by: Page, name: string, role: "adult" | "young" = "adult"): Promise<Device> {
  const own = await house.person(name, { role }), who = await idOf(own.page), d = await house.device("android")
  await ask(d.page, "/api/pin/use", { pin: (await ask<{ pin: string }>(by, "/api/pin", { member: who })).pin, device: "Android", lang: "it" })
  await own.page.request.post("/api/leave"); await own.context.close()
  await d.page.goto("/"); await inside(d.page)
  return d
}
const ready = (p: Page) => p.evaluate(async () => { await navigator.serviceWorker.ready })

beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno")).page; await tell(elena, add("plant", { name: "Basilico", pot: "small" }, basilico)) }, 60_000)
afterAll(async () => { await house?.close() })

test("a phone that the server has signed out still works while something waits on it: one enters again, and it leaves", async () => {
  const { page, context } = await house.person("Marta"), pin = (await ask<{ pin: string }>(page, "/api/pin", {})).pin
  await water(page, "Basilico").waitFor(); await ready(page); await cut(context)
  await water(page, "Basilico").click()
  await expect.poll(async () => (await kept(page)).waiting).toBe(1)
  await page.request.post("/api/leave"); await rejoin(context)
  await page.waitForURL("**/enter")
  // as every minute, and whenever the network is back
  await page.evaluate(() => { dispatchEvent(new Event("online")) })
  await page.getByLabel("PIN di 6 cifre").fill(pin)
  await button(page, "Entra").click(); await inside(page)
  await expect.poll(async () => (await kept(page)).waiting).toBe(0)
  await context.close()
})

test("taken out of the open family while the other one is in the bin: one still signs out", async () => {
  const lago = await made(elena, "Lago"), monti = await made(elena, "Monti"), { page, context } = await house.device("android")
  const link = async (family: string) => (await ask<{ link: string }>(elena, "/api/invite", { name: "Anna", role: "adult" }, family)).link.split("/").at(-1)
  await ask(page, "/api/join", { invite: await link(lago), name: "Anna", device: "Android", lang: "it" }); await ask(page, "/api/join", { invite: await link(monti) })
  await tellIn(elena, lago, add("plant", { name: "Menta", pot: "small" }))
  await page.goto(`/?family=${lago}`); await water(page, "Menta").waitFor(); await ready(page); await cut(context)
  await water(page, "Menta").click()
  await expect.poll(async () => (await kept(page, DB(lago))).waiting).toBe(1)
  await elena.request.delete("/api/member", { data: { id: await idOf(page) }, ...at(lago) }); await elena.request.delete("/api/family", at(monti))
  await rejoin(context)
  await page.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
  expect(await isIn(page)).toBe(false)
  await context.close()
})

test("the storage does not open and a photo waits for its plant: signing out says once that it is lost", async () => {
  const { page, context } = await fragile(house, "Nora")
  await page.goto("/add"); await cut(context)
  await page.locator("input[type=file][multiple]").setInputFiles(await picture(page)); await page.getByLabel("Nome della pianta").fill("Timo")
  await button(page, "Avanti").click(); await button(page, "Aggiungi la pianta").click()
  await expect.poll(async () => (await kept(page)).waiting).toBeGreaterThan(0)
  // the network comes back once the app is open again without its copy: before that the plant would still leave
  await breakAt(page, "open"); await page.goto("/settings"); await button(page, "Esci").waitFor(); await rejoin(context)
  // it is asked several times before it is given up: about 15 seconds
  await button(page, "Esci").click()
  await expect.poll(() => page.getByRole("alert").allTextContents(), { timeout: 40_000 }).toContain("Se esci si perde: 1 foto. Tocca ancora per uscire.")
  await button(page, "Esci").click()
  await page.waitForURL("**/enter", { timeout: 40_000 })
  await context.close()
}, 120_000)

test("a new family: who would be out of every phone comes later with a link, and is told by name", async () => {
  const { page, context } = await lent(elena, "Paolo", "young"), dario = await house.person("Dario")
  await bruno.goto("/family/new")
  await bruno.getByLabel("Come la chiami").fill("Mare"); await bruno.getByLabel("E quella di adesso").fill("Casa nostra").catch(() => {})
  for (const name of ["Dario", "Paolo"]) await bruno.getByRole("switch", { name }).click()
  await button(bruno, "Crea la famiglia").click()
  await bruno.getByRole("alert").getByText("Da invitare dopo con un link, per non restare fuori da Potsy: Paolo. Tocca ancora per creare la famiglia.").waitFor()
  expect(await Promise.all(["Dario", "Paolo"].map((name) => bruno.getByRole("switch", { name }).getAttribute("aria-checked")))).toEqual(["true", "false"])
  await button(bruno, "Crea la famiglia").click()
  await button(bruno, "Le tue famiglie: Mare").waitFor()
  expect(await isIn(page)).toBe(true)
  await dario.context.close(); await context.close()
})

test("whoever set up the phones of the others does not leave them outside", async () => {
  const { page, context } = await lent(elena, "Carla"), valle = await made(elena, "Valle", [await idOf(page)])
  await elena.goto(`/?family=${valle}`); await button(elena, "Le tue famiglie: Valle").waitFor(); await elena.goto("/family/edit")
  await button(elena, "Esci dalla famiglia").click(); await elena.getByRole("dialog").getByRole("button", { name: "Esci", exact: true }).click()
  await elena.getByRole("dialog").getByText("Se esci tu, gli altri adulti restano chiusi fuori. Chiedi a uno di loro di toglierti, dal suo telefono.").waitFor()
  expect(await isIn(page)).toBe(true)
  await context.close()
})
