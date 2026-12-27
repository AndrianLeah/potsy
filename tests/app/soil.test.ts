// The plant's page: how the soil is these days, why that day, and when a pot is no longer like itself.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, look, openHouse, sent, tell, town } from "./house.ts"

let house: House, elena: Page
const DAY = 86_400_000, ago = (days: number) => Date.now() - days * DAY, sala = crypto.randomUUID()
const ids: Record<string, string> = {}
const plant = (name: string, more: object = {}) => add("plant", { name, pot: "medium", place: sala, ...more }, (ids[name] = crypto.randomUUID()))
const watered = (name: string, ...days: number[]) => days.map((d) => add("answer", { plant: ids[name], kind: "watered", at: ago(d) }))
/** Found still moist: only this teaches that a pot takes longer. */
const moist = (name: string, ...days: number[]) => days.map((d) => add("answer", { plant: ids[name], kind: "moist", at: ago(d) }))
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  await town(elena)
  await tell(elena, add("place", { name: "Soggiorno", kind: "room", position: 1 }, sala), plant("Pilea", { type: "tropical" }), plant("Potos", { type: "climber" }), plant("Aloe"), plant("Ficus", { type: "tropical" }))
  await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })
const drops = (p: Page) => p.locator(".soil li").evaluateAll((all) => all.map((li) => (li as HTMLElement).dataset.soil))
const fact = (p: Page, label: string) => p.locator("dialog .fact").filter({ has: p.getByText(label, { exact: true }) })

test("nobody knows when it had water: it asks to touch the soil, and shows no days", async () => {
  await elena.goto(`/plant/${ids.Aloe}`)
  await elena.getByText("Non so quando ha avuto acqua. Tocca la terra e dimmi com'è.").waitFor()
  expect(await elena.locator(".soil li").count()).toBe(0)
})

test("seven days of soil, with today among them, and the day of the check", async () => {
  await tell(elena, ...watered("Pilea", 2)); await look(elena)
  await elena.goto(`/plant/${ids.Pilea}`)
  await elena.locator(".soil li").nth(6).waitFor()
  const all = await drops(elena)
  expect(all[0]).toBe("watered")
  expect(all).toContain("check")
  expect(await elena.locator(".soil [aria-current=date]").count()).toBe(1)
  // the weekday above, the number below
  expect(await elena.locator(".soil [aria-current=date]").innerText()).toMatch(/^Oggi\n\d+$/)
  await elena.getByText(/^Da controllare /).waitFor()
  await button(elena, "Annaffiata").click()
  await expect.poll(async () => (await drops(elena)).filter((d) => d === "watered").length).toBe(1)
  await expect.poll(() => elena.locator(".soil li").first().getAttribute("aria-current")).toBe("date")
})

test("why that day: what is usual, this pot, the weather, and what it learnt from", async () => {
  await tell(elena, ...watered("Potos", 72, 60, 48, 36, 24, 12), ...moist("Potos", 63, 51, 39, 27, 15, 3)); await look(elena)
  await elena.goto(`/plant/${ids.Potos}`)
  await elena.getByRole("button", { name: /^Perché/ }).click()
  const dialog = elena.getByRole("dialog")
  await fact(elena, "Rampicante o ricadente, vaso medio").waitFor()
  // whatever is shown adds up: the weather has its line only when it changes something
  const all = await elena.locator("dialog .fact b").allInnerTexts(), days = all.map((d) => parseInt(d.replace("+", "").replace("−", "-"))), total = days.pop()
  expect(days.length).toBeGreaterThan(1)
  expect(days.reduce((sum, d) => sum + d, 0)).toBe(total)
  await fact(elena, "In tutto").waitFor()
  await fact(elena, "Il tuo vaso asciuga dopo").waitFor()
  await dialog.getByText("Ho imparato da 5 annaffiature.").waitFor()
  await button(elena, "Chiudi").click()
  // a plant of which it knows nothing yet
  await elena.goto(`/plant/${ids.Pilea}`)
  await button(elena, "Perché quel giorno?").click()
  await dialog.getByText(/^Parto da quello che si sa|^Ho imparato da 1 annaffiatura/).waitFor()
})

test("a pot that dries much faster than it used to gets a remark, and a new pot puts it away", async () => {
  await tell(elena, ...watered("Ficus", ...Array.from({ length: 9 }, (_, i) => 36 + (i + 1) * 12), ...Array.from({ length: 9 }, (_, i) => 4 + i * 4))); await look(elena)
  await elena.goto(`/plant/${ids.Ficus}`)
  await elena.getByText("Asciuga prima", { exact: true }).waitFor()
  await elena.getByText(/^\d+ giorni invece di \d+\. Forse il vaso è piccolo$/).waitFor()
  await elena.getByText("Asciuga prima", { exact: true }).click(); await elena.getByRole("dialog").getByRole("button", { name: "Rinvasata" }).click()
  await expect.poll(() => elena.getByText("Asciuga prima", { exact: true }).count()).toBe(0)
  await elena.getByText("Rinvasata, Elena").waitFor()
  // watering is still to do: a new pot is not water
  await button(elena, "Annaffiata").waitFor()
  await sent(elena)
})

test("the list says when to check each, and the place what its pots have taught", async () => {
  await elena.goto("/plants")
  await elena.getByRole("link").filter({ hasText: "Aloe" }).getByText("Da controllare oggi").waitFor()
  await elena.getByRole("link").filter({ hasText: "Pilea" }).getByText(/^Da controllare (domenica|lunedì|martedì|mercoledì|giovedì|venerdì|sabato|il \d+ )/).waitFor()
  // several pots that take longer than expected
  for (const name of ["Uno", "Due", "Tre", "Quattro"]) { await tell(elena, plant(name, { type: "tropical" })); await tell(elena, ...watered(name, 75, 60, 45, 30, 15), ...moist(name, 64, 49, 34, 19)) }
  await look(elena)
  await elena.goto(`/place/${sala}`)
  await elena.getByRole("heading", { name: "Cosa ho imparato" }).waitFor()
  await elena.getByText("Qui i vasi asciugano dopo il previsto. Le piante nuove partono già da questo.").waitFor()
})
