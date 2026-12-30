// Out of a family on the phone: leaving, the bin for a week, and what is shown to someone who has none open.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, cut, DB, type Device, type House, inside, kept, look, openHouse, picture, rejoin, sent, tellIn } from "./house.ts"

let house: House, elena: Page, bruno: Device, anna: Page, paolo: Page
const id = () => crypto.randomUUID(), at = (family: string) => ({ headers: { "x-home": family } })
const above = (p: Page, name: string) => button(p, `Le tue famiglie: ${name}`)
const sheet = (p: Page, name: string) => p.getByRole("dialog", { name })
const rows = async (p: Page, family: string) => ((await (await p.request.post("/api/sync", { data: { since: 0, changes: [] }, ...at(family) })).json()) as { rows: Record<"answer" | "member", { id: string; name: string; plant: string; kind: string; removed: number }[]> }).rows
const members = async (p: Page, family: string) => (await rows(p, family)).member.filter((m) => !m.removed).map((m) => m.name).sort()
/** One more family, with these people of the first one. */
async function made(name: string, ...with_: string[]): Promise<string> {
  const { member } = await rows(elena, "home"), people = member.filter((m) => with_.includes(m.name)).map((m) => m.id)
  return ((await (await elena.request.post("/api/family", { data: { name, people, first: "Casa nostra" } })).json()) as { id: string }).id
}
const open = async (p: Page, family: string, name: string) => { await p.goto(`/?family=${family}`); await above(p, name).waitFor() }
const bin = (p: Page) => p.locator("section").filter({ has: p.getByRole("heading", { name: "Cestino" }) })
/** Someone who is only in that family. */
async function only(family: string, name: string, role: string): Promise<Page> {
  const { page } = await house.device("android"), r = await elena.request.post("/api/invite", { data: { name, role }, ...at(family) })
  await page.request.post("/api/join", { data: { invite: ((await r.json()) as { link: string }).link.split("/").at(-1), name, device: "Android", lang: "it" } })
  await page.goto("/"); await inside(page)
  return page
}
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page; bruno = await house.person("Bruno"); paolo = (await house.person("Paolo", { role: "young" })).page }, 60_000)
afterAll(async () => { await house?.close() })

test("whoever leaves lands in another family, and what they did stays with the others", async () => {
  const nonni = await made("Nonni", "Bruno", "Paolo"), aloe = id()
  await tellIn(elena, nonni, add("plant", { name: "Aloe", pot: "small" }, aloe))
  await open(bruno.page, nonni, "Nonni")
  await bruno.page.getByRole("button", { name: "Annaffiata, Aloe" }).click()
  await bruno.page.goto("/family/edit")
  await button(bruno.page, "Esci dalla famiglia").click()
  await sheet(bruno.page, "Esci da Nonni?").getByText("Le sue piante restano a chi c'è. Per tornare ti serve un invito.").waitFor()
  await button(bruno.page, "Lascia").click()
  expect(await members(elena, nonni)).toEqual(["Bruno", "Elena", "Paolo"])
  await button(bruno.page, "Esci dalla famiglia").click(); await sheet(bruno.page, "Esci da Nonni?").getByRole("button", { name: "Esci", exact: true }).click()
  await inside(bruno.page)
  expect(await bruno.page.getByRole("button", { name: /Le tue famiglie/ }).count()).toBe(0)
  expect(await members(elena, nonni)).toEqual(["Elena", "Paolo"])
  expect((await rows(elena, nonni)).answer.filter((a) => a.plant === aloe).map((a) => a.kind)).toEqual(["watered"])
  expect(await bruno.page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(["potsy"])
  // the last adult cannot
  await open(elena, nonni, "Nonni"); await elena.goto("/family/edit")
  await button(elena, "Esci dalla famiglia").click(); await sheet(elena, "Esci da Nonni?").getByRole("button", { name: "Esci", exact: true }).click()
  await elena.getByText("Qui sei l'ultimo adulto. Invitane prima un altro, o elimina la famiglia.").waitFor()
  // a young person has nothing to edit, but may leave
  await open(paolo, nonni, "Nonni"); await paolo.goto("/family")
  await paolo.getByRole("heading", { name: "Nonni", exact: true }).waitFor()
  expect(await button(paolo, "Modifica").count()).toBe(0)
  expect(await button(paolo, "Elimina la famiglia").count()).toBe(0)
  await button(paolo, "Esci dalla famiglia").click(); await sheet(paolo, "Esci da Nonni?").getByRole("button", { name: "Esci", exact: true }).click()
  await inside(paolo)
  expect(await members(elena, nonni)).toEqual(["Elena"])
  // so that the next test starts with one
  await elena.request.delete("/api/family", at(nonni))
})

test("a family goes to the bin, says until when, and comes back with everything", async () => {
  const mare = await made("Mare", "Bruno"), felce = id()
  await tellIn(elena, mare, add("plant", { name: "Felce", pot: "small" }, felce))
  await open(elena, mare, "Mare"); await elena.goto("/family/edit")
  await button(elena, "Elimina la famiglia").click()
  await sheet(elena, "Elimini Mare?").getByText("Resta nel cestino una settimana. Poi spariscono per tutti le sue piante, le foto e la storia, anche dalla copia.").waitFor()
  await sheet(elena, "Elimini Mare?").getByRole("button", { name: "Elimina", exact: true }).click()
  await inside(elena)
  // with one family left there is no list: it is where one more is added
  expect(await elena.getByRole("button", { name: /Le tue famiglie/ }).count()).toBe(0)
  await elena.goto("/family")
  const row = bin(elena).locator(".row").filter({ hasText: "Mare" })
  await row.getByText("Sparisce tra 7 giorni").waitFor()
  await row.getByRole("button", { name: "Rimetti" }).click()
  await above(elena, "Mare").waitFor({ state: "detached" })
  await elena.getByRole("heading", { name: "Casa nostra", exact: true }).waitFor()
  await elena.goto("/"); await above(elena, "Casa nostra").click()
  await sheet(elena, "Le tue famiglie").getByRole("radio", { name: /Mare/ }).click()
  await above(elena, "Mare").waitFor()
  await elena.getByRole("button", { name: "Annaffiata, Felce" }).waitFor()
  await elena.request.delete("/api/family", at(mare))
})

test("what waits on a phone for a family in the bin is not lost: it leaves when the family is back", async () => {
  const lago = await made("Lago", "Bruno"), menta = id(), { page, context } = bruno
  await tellIn(elena, lago, add("plant", { name: "Menta", pot: "small" }, menta))
  await open(page, lago, "Lago"); await page.getByRole("button", { name: "Annaffiata, Menta" }).waitFor()
  await cut(context)
  await page.getByRole("button", { name: "Annaffiata, Menta" }).click()
  await elena.request.delete("/api/family", at(lago))
  await rejoin(context)
  await inside(page)
  await expect.poll(() => page.evaluate(() => localStorage.getItem("open"))).toBe("home")
  await elena.request.post("/api/family/back", { data: { id: lago } })
  await page.reload(); await above(page, "Casa nostra").waitFor()
  await sent(page, DB(lago))
  await expect.poll(async () => (await rows(elena, lago)).answer.filter((a) => a.plant === menta).map((a) => a.kind)).toEqual(["watered"])
  await elena.request.delete("/api/family", at(lago))
})

test("with no family open: an adult takes it back, the others wait or make their own", async () => {
  const monti = await made("Monti"); anna = await only(monti, "Anna", "adult"); const luca = await only(monti, "Luca", "young")
  await elena.request.delete("/api/family", at(monti))
  for (const p of [anna, luca]) {
    await p.goto("/plants")
    await p.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
    await p.getByText("Creane una, o chiedi un invito a chi ne ha già una.").waitFor()
    expect(await p.locator("nav").count()).toBe(0)
  }
  expect(await bin(luca).count()).toBe(0)
  await button(luca, "Crea la famiglia").click()
  await luca.getByLabel("Come la chiami").fill("Luca e basta")
  expect(await luca.getByRole("switch").count()).toBe(0)
  await button(luca, "Crea la famiglia").click()
  await inside(luca)
  await luca.goto("/family"); await button(luca, "Invita qualcuno").waitFor()
  await bin(anna).getByRole("button", { name: "Rimetti" }).click()
  await inside(anna)
  // he is in both now, and may sign out from the empty screen too
  await elena.request.delete("/api/family", at(monti))
  await anna.goto("/"); await anna.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
  await button(anna, "Esci").click()
  await anna.waitForURL("**/enter")
  expect((await anna.request.get("/api/me")).status()).toBe(401)
})

/** One more family with one plant, open on this phone, where it is watered without a network; then an adult puts the family in the bin. */
async function watered(p: Page, family: string, name: string): Promise<string> {
  const plant = id(), context = p.context()
  await tellIn(elena, family, add("plant", { name, pot: "small" }, plant))
  await p.goto(`/?family=${family}`); await p.getByRole("button", { name: `Annaffiata, ${name}` }).waitFor()
  await p.evaluate(async () => { await navigator.serviceWorker.ready })
  await cut(context)
  await p.getByRole("button", { name: `Annaffiata, ${name}` }).click()
  await expect.poll(async () => (await kept(p, DB(family))).waiting).toBe(1)
  await elena.request.delete("/api/family", at(family))
  await rejoin(context)
  return plant
}
const done = async (family: string, plant: string) => (await rows(elena, family)).answer.filter((a) => a.plant === plant).map((a) => a.kind)
const LOSES = "Se esci si perde: quello che hai fatto in una famiglia nel cestino. Tocca ancora per uscire."

test("a young person hears nothing of a family in the bin, but what waits for it on their phone leaves when it is back", async () => {
  const fiume = await made("Fiume", "Paolo"), plant = await watered(paolo, fiume, "Salvia")
  await expect.poll(() => paolo.evaluate(() => localStorage.getItem("open"))).toBe("home")
  await inside(paolo)
  expect((await kept(paolo, DB(fiume))).waiting).toBe(1)
  await paolo.goto("/family"); await paolo.getByRole("heading", { name: "Famiglia", exact: true }).waitFor()
  expect([await bin(paolo).count(), await paolo.getByText("Fiume").count()]).toEqual([0, 0])
  // looked over at each opening, and still there
  await paolo.goto("/"); await inside(paolo); await look(paolo)
  expect((await kept(paolo, DB(fiume))).waiting).toBe(1)
  await elena.request.post("/api/family/back", { data: { id: fiume } })
  await paolo.goto("/")
  await expect.poll(() => done(fiume, plant)).toEqual(["watered"])
  await elena.request.delete("/api/family", at(fiume))
})

test("a young person whose only family is in the bin: what waits leaves when it is back; the list an older app kept says nothing of the bin", async () => {
  const bosco = await made("Bosco"), page = await only(bosco, "Dario", "young"), plant = await watered(page, bosco, "Rosa"), errors: string[] = []
  page.on("pageerror", (e) => errors.push(String(e)))
  await page.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
  await page.evaluate(() => { const { closed: _, ...me } = JSON.parse(localStorage.getItem("me")!) as { closed: string[] }; localStorage.setItem("me", JSON.stringify(me)) })
  await page.goto("/"); await page.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
  await elena.request.post("/api/family/back", { data: { id: bosco } })
  await look(page); await inside(page)
  await expect.poll(() => done(bosco, plant)).toEqual(["watered"])
  expect(errors).toEqual([])
  await elena.request.delete("/api/family", at(bosco))
})

test("signing out while something waits for the only family, which is in the bin: it says once what is lost", async () => {
  for (const [name, role] of [["Carlo", "adult"], ["Nora", "young"]] as const) {
    const valle = await made("Valle"), page = await only(valle, name, role), plant = await watered(page, valle, "Edera")
    await page.getByRole("heading", { name: "Nessuna famiglia aperta" }).waitFor()
    await button(page, "Esci").click()
    await page.getByRole("alert").getByText(LOSES).waitFor()
    expect((await page.request.get("/api/me")).status(), name).toBe(200)
    await button(page, "Esci").click()
    await page.waitForURL("**/enter")
    expect((await page.request.get("/api/me")).status(), name).toBe(401)
    expect((await kept(page, DB(valle))).waiting, name).toBe(0)
    await elena.request.post("/api/family/back", { data: { id: valle } })
    expect(await done(valle, plant)).toEqual([])
    await elena.request.delete("/api/family", at(valle))
  }
}, 40_000)

test("signing out from another family says it too, with the plants half added, and only if something waits", async () => {
  const { page, context } = await house.person("Marta"), isola = await made("Isola", "Marta")
  await page.goto("/add"); await page.locator("input[type=file][multiple]").setInputFiles(await picture(page)); await page.getByLabel("Nome della pianta").fill("Da finire")
  await watered(page, isola, "Timo")
  await expect.poll(() => page.evaluate(() => localStorage.getItem("open"))).toBe("home")
  await page.goto("/settings")
  await button(page, "Esci").click()
  await page.getByRole("alert").getByText("Se esci si perde: 1 pianta da finire, quello che hai fatto in una famiglia nel cestino. Tocca ancora per uscire.").waitFor()
  // to its last line, and not under the bar at the bottom
  expect(await page.getByRole("alert").evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.left + 4, r.bottom - 4) === e })).toBe(true)
  await button(page, "Esci").click()
  await page.waitForURL("**/enter")
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual(["potsy"])
  await context.close()
  // nothing waits there: nothing to say
  const luca = await house.person("Luca"), baita = await made("Baita", "Luca")
  await luca.page.goto(`/?family=${baita}`); await above(luca.page, "Baita").waitFor()
  await elena.request.delete("/api/family", at(baita)); await luca.page.goto("/settings")
  await expect.poll(() => luca.page.evaluate(() => localStorage.getItem("open"))).toBe("home")
  await luca.page.goto("/settings"); await button(luca.page, "Esci").click()
  await luca.page.waitForURL("**/enter")
  await luca.context.close()
}, 40_000)
