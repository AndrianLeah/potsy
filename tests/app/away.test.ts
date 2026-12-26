import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Exchange } from "../../shared/types.ts"
import { add, button, type House, inside, look, openHouse, sent, tab, tell, town } from "./house.ts"

const at = (iso: string) => Date.parse(`${iso}T10:00:00Z`)
const balcony = crypto.randomUUID(), basil = crypto.randomUUID(), cactus = crypto.randomUUID()
let house: House, elena: Page, context: BrowserContext, errors: string[]
beforeAll(async () => {
  house = await openHouse()
  ;({ page: elena, context, errors } = await house.person("Elena"))
  await context.addInitScript(() => { navigator.share = async (d) => { (window as unknown as { told?: string }).told = d?.text } })
  await town(elena)
  await tell(elena, add("place", { name: "Balcone", kind: "balcony", rain: 1, position: 1 }, balcony), add("plant", { name: "Basilico", type: "herb", species: "Ocimum basilicum", place: balcony, pot: "small" }, basil), add("plant", { name: "Cactus", type: "succulent", pot: "large" }, cactus),
    add("answer", { plant: basil, kind: "watered", at: at("2026-06-30") }), add("answer", { plant: cactus, kind: "watered", at: at("2026-06-30") }))
}, 60_000)
afterAll(async () => { expect(errors).toEqual([]); await house?.close() })

/** Not a clock that stands still: Vue ignores a tap of the same moment in which its row was drawn. */
const day = async (iso: string, path = "/") => { await context.clock.setSystemTime(at(iso)); await elena.goto(path); await elena.locator("h1").first().waitFor(); await look(elena) }
const answers = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows

test("two dates, and it says who will be thirsty, when, and who lasts", async () => {
  await day("2026-07-01")
  await tab(elena, "Casa").click()
  await elena.getByRole("link").filter({ hasText: "Vacanze" }).click()
  await elena.getByRole("button", { name: "Partite Da scegliere" }).click()
  await elena.getByLabel("Che giorno?").fill("2026-07-10")
  await button(elena, "Salva").click()
  // the other day is asked at once
  await elena.locator("dialog").getByText("Tornate").waitFor()
  await elena.getByLabel("Che giorno?").fill("2026-07-20")
  await button(elena, "Salva").click()
  await elena.getByRole("heading", { name: "1 pianta avrà sete" }).waitFor()
  await elena.getByRole("link").filter({ hasText: "Basilico" }).getByText(/luglio.*, se non piove/).waitFor()
  await elena.getByText("L'altra resiste, se le bagni giovedì 9 luglio.").waitFor()
  await button(elena, "Manda la lista a chi passa").click()
  const told = await elena.evaluate(() => (window as unknown as { told: string }).told)
  expect(told).toMatch(/^Le piante da bagnare\n\n\p{Lu}\p{L}+ \d+ luglio\n• Basilico \(Balcone\), se non piove/u)
  expect(told).not.toContain("Cactus")
})

test("the day to leave after that of the return: the return is asked again", async () => {
  await elena.getByRole("button", { name: /^Partite/ }).click()
  await elena.getByLabel("Che giorno?").fill("2026-07-25")
  await button(elena, "Salva").click()
  await elena.locator("dialog").getByText("Tornate").waitFor()
  await elena.getByLabel("Che giorno?").fill("2026-07-24")
  expect(await button(elena, "Salva").getAttribute("aria-disabled") ?? await button(elena, "Salva").isDisabled()).toBeTruthy()
  await elena.keyboard.press("Escape")
  await elena.getByRole("button", { name: "Tornate Da scegliere" }).waitFor()
  await sent(elena)
  await tell(elena, { table: "home", id: "home", set: { away_from: "2026-07-10", away_to: "2026-07-20" } })
})

test("someone young sees the days and cannot change them", async () => {
  const young = await house.person("Ugo", { role: "young" })
  await young.context.clock.setFixedTime(at("2026-07-02"))
  await young.page.goto("/away")
  await young.page.getByText("Venerdì 10 luglio").waitFor()
  expect(await young.page.getByRole("button", { name: /Partite|Tornate|Togli/ }).count()).toBe(0)
  expect(young.errors).toEqual([])
})

test("the evening before, away, and back: one tap each, and the plan becomes what happened", async () => {
  await day("2026-07-09")
  await elena.getByText("Da bagnare prima di partire: Basilico").waitFor()
  await elena.locator(".row").filter({ hasText: "Domani partite" }).getByRole("button").click()
  await expect.poll(async () => elena.locator(".row").filter({ hasText: "Domani partite" }).getByRole("button").count()).toBe(0)
  await sent(elena)
  expect((await answers()).answer.filter((a) => a.kind === "all").map((a) => a.plant).sort()).toEqual([basil])

  // a pot that comes to the house while they are away
  const late = crypto.randomUUID()
  await tell(elena, add("plant", { name: "Menta", type: "herb", species: "Mentha spicata", place: balcony, pot: "small" }, late), add("answer", { plant: late, kind: "moist", at: at("2026-07-18") }))

  await day("2026-07-12")
  await elena.getByText("Siete via fino al 20 luglio").waitFor()

  await day("2026-07-21")
  await inside(elena)
  await elena.getByText("Qualcuno ha bagnato le piante?").waitFor()
  await button(elena, "Sì").click()
  await expect.poll(async () => elena.getByText("Qualcuno ha bagnato le piante?").count()).toBe(0)
  await sent(elena)
  const { answer, home } = await answers(), came = answer.filter((a) => a.kind === "all" && a.at > at("2026-07-10"))
  expect(came.length).toBeGreaterThan(0)
  // nobody saw the soil: the app learns nothing from them
  expect(came.every((a) => a.note === "away")).toBe(true)
  expect(came.every((a) => a.at < at("2026-07-20"))).toBe(true); expect(new Set(came.map((a) => a.plant))).not.toContain(cactus)
  expect(came.filter((a) => a.plant === late && a.at < at("2026-07-17"))).toEqual([])
  expect(home[0]).toMatchObject({ away_from: null, away_to: null })
})
