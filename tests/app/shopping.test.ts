// The feed and the soil for all the plants together: what for, what is there already, and the list to send.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Answer, Home, Plant } from "../../shared/types.ts"
import { add, type House, look, openHouse, sent, tab, tell } from "./house.ts"

const DAY = 86_400_000, may = (year: number) => Date.UTC(year, 4, 12, 8), year = new Date().getUTCFullYear(), NOW = may(year) < Date.now() ? may(year) : may(year - 1)
let house: House, elena: Page, ugo: Page
const ids: Record<string, string> = {}, plant = (name: string, more: Partial<Plant>) => add("plant", { name, pot: "medium", ...more }, (ids[name] = crypto.randomUUID()))
const said = (name: string, kind: Answer["kind"], days: number) => add("answer", { plant: ids[name], kind, at: NOW - days * DAY })
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page; ugo = (await house.person("Ugo", { role: "young" })).page
  await tell(elena, plant("Ficus", { species: "Ficus elastica", type: "tropical" }), plant("Vanda", { type: "orchid" }), plant("Camelia", { species: "Camellia japonica", type: "shrub" }), plant("Dionea", { species: "Dionaea muscipula", type: "tropical" }), plant("Rosa", { species: "Rosa", type: "shrub", pot: "ground" }), plant("Felce", { type: "fern" }))
  await tell(elena, said("Ficus", "watered", 400), said("Ficus", "watered", 1), said("Vanda", "watered", 5), said("Vanda", "repotted", 20), said("Camelia", "repotted", 10), said("Dionea", "watered", 400), said("Rosa", "watered", 3), said("Felce", "repotted", 5))
  for (const p of [elena, ugo]) { await look(p); await p.clock.setSystemTime(NOW); await p.goto("/") }
}, 60_000)
afterAll(async () => { await house?.close() })
const group = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
const rows = async (page: Page, title: string) => (await group(page, title).locator(".row .words").allInnerTexts()).map((s) => s.replace(/\n+/g, " | "))
const home = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { home: Home[] } }).rows.home[0]!

// in mid May: the orchid is fed from early June, which is near enough; the fern from mid June and the camellia in March, so neither is bought yet, and the fern is not named with the ficus
test("what to buy in the next 30 days, for whom and by when; what grows in the ground, needs little or is needed later asks for nothing", async () => {
  await tab(elena, "Casa").click(); await elena.locator(".row", { hasText: "Questo mese" }).click()
  await elena.locator(".row", { hasText: "Cosa comprare" }).click(); await elena.waitForURL("**/shopping")
  expect(await rows(elena, "Concime")).toEqual(["Concime per piante verdi | Ficus", expect.stringMatching(/^Concime per orchidee \| Vanda, tra 3 settimane$/)])
  expect(await rows(elena, "Terra per i rinvasi")).toEqual(["Terriccio per piante carnivore | Dionea", "Terriccio per piante verdi | Ficus"])
})

test("I have it, it is finished: for everyone, and by anyone", async () => {
  await elena.getByRole("button", { name: "Ce l'ho, Concime per piante verdi" }).click(); await group(elena, "Avete già").getByText("Concime per piante verdi").waitFor()
  await elena.waitForTimeout(600); await elena.getByRole("button", { name: "Ce l'ho, Terriccio per piante verdi" }).click(); await sent(elena)
  expect((await home()).have).toBe("feed.green soil.house")
  await look(ugo); await ugo.goto("/shopping")
  await expect.poll(() => rows(ugo, "Avete già")).toEqual(["Concime per piante verdi", "Terriccio per piante verdi"])
  await ugo.waitForTimeout(600); await ugo.getByRole("button", { name: "Non c'è più, Concime per piante verdi" }).click(); await sent(ugo)
  expect((await home()).have).toBe("soil.house")
  await expect.poll(async () => (await rows(ugo, "Concime"))[0]).toBe("Concime per piante verdi | Ficus")
})

test("the list to send has only what is missing", async () => {
  await look(elena)
  await elena.evaluate(() => { Object.defineProperty(navigator, "share", { configurable: true, value: async (d: { text: string }) => { (window as unknown as { shared: string }).shared = d.text } }) })
  await elena.getByRole("button", { name: "Manda la lista" }).click()
  expect(await elena.evaluate(() => (window as unknown as { shared: string }).shared)).toBe("Cosa comprare\n\n• Terriccio per piante carnivore: Dionea\n• Concime per piante verdi: Ficus\n• Concime per orchidee: Vanda")
})
