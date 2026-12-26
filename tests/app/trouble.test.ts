import type { BrowserContext, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Exchange } from "../../shared/types.ts"
import { add, button, type House, look, openHouse, sent, tell } from "./house.ts"

const DAY = 86_400_000, NOW = Date.now(), room = crypto.randomUUID(), pothos = crypto.randomUUID()
let house: House, elena: Page, context: BrowserContext, errors: string[]
beforeAll(async () => {
  house = await openHouse()
  ;({ page: elena, context, errors } = await house.person("Elena"))
  await tell(elena, add("place", { name: "Soggiorno", kind: "room", position: 1 }, room), add("plant", { name: "Potos", type: "tropical", species: "Epipremnum aureum", place: room, pot: "medium" }, pothos),
    ...(["watered", "moist", "moist", "moist", "moist"] as const).map((kind, i) => add("answer", { plant: pothos, kind, at: NOW - (40 - i * 4) * DAY })))
  await look(elena)
}, 60_000)
afterAll(async () => { expect(errors).toEqual([]); await house?.close() })

const choose = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click()
const heading = (p: Page, name: string) => p.getByRole("heading", { name, exact: true }).waitFor()
const notes = async () => ((await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as Exchange).rows.answer.filter((a) => ["trouble", "better", "same"].includes(a.kind) && !a.undone).sort((a, b) => a.at - b.at).map((a) => a.note ?? a.kind)

test("two taps from the plant's page to the likeliest cause, with what the app has seen", async () => {
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await choose(elena, "Foglie gialle")
  await choose(elena, "Vecchie e nuove")
  await heading(elena, "Troppa acqua")
  await elena.getByText("La terra era ancora umida 4 volte su 5.").waitFor()
  // back is one step
  await elena.goBack()
  await heading(elena, "Quali foglie?")
  await elena.goForward()
  await heading(elena, "Troppa acqua")
  await elena.waitForTimeout(600)
  // not that one: the next, and nothing is written yet
  await choose(elena, "Non è così")
  await elena.getByText("Può essere anche questo.").waitFor()
  expect(await notes()).toEqual([])
})

test("what is tried is on the plant's page, can be taken back, and the pot waits longer", async () => {
  await elena.goto(`/plant/${pothos}/help?see=yellow&how=all`)
  await heading(elena, "Troppa acqua")
  await choose(elena, "Lo provo")
  await button(elena, "Sta meglio").waitFor()
  await sent(elena)
  expect(await notes()).toEqual(["yellow.all.wet"])
  await elena.waitForTimeout(600)
  await choose(elena, "Annulla")
  await button(elena, "Lo provo").waitFor()
  await sent(elena)
  expect(await notes()).toEqual([])
  await elena.waitForTimeout(600)
  await choose(elena, "Lo provo")
  await button(elena, "Sta meglio").waitFor()
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Foglie gialle" }).getByText(/^Troppa acqua, dal /).waitFor()
})

test("back from what is being tried goes to the plant, not through the questions again", async () => {
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Foglie gialle" }).click()
  await button(elena, "Sta meglio").waitFor()
  await choose(elena, "Macchie")
  await elena.getByRole("button", { name: "Scure, con un bordo giallo" }).click()
  await button(elena, "Lo provo").waitFor()
  await elena.waitForTimeout(600)
  await choose(elena, "Lo provo")
  await button(elena, "Sta meglio").waitFor()
  await elena.waitForTimeout(600)
  await elena.goBack()
  await elena.waitForURL((u) => u.pathname === `/plant/${pothos}`)
  await sent(elena)
  // taken back: the test after this one goes on with the yellow leaves
  await elena.goForward()
  await choose(elena, "Annulla")
  await button(elena, "Lo provo").waitFor()
  await elena.goBack()
  await elena.waitForURL((u) => u.pathname === `/plant/${pothos}`)
  await sent(elena)
})

test("after two weeks Today asks; still the same goes on with the next cause, better ends it", async () => {
  expect(await elena.goto("/").then(() => elena.getByText("Potos sta meglio?").count())).toBe(0)
  // not a clock that stands still: Vue ignores a tap of the same moment in which its row was drawn
  await context.clock.setSystemTime(Date.now() + 15 * DAY)
  await elena.goto("/")
  await elena.getByText("Potos sta meglio?").waitFor()
  await choose(elena, "Come prima")
  await heading(elena, "Foglie gialle")
  await elena.getByText("Lo provo").waitFor()
  expect(await elena.getByRole("heading", { name: "Troppa acqua" }).count()).toBe(0)
  await elena.waitForTimeout(600)
  await choose(elena, "Lo provo")
  await button(elena, "Sta meglio").waitFor()
  await elena.waitForTimeout(600)
  await choose(elena, "Sta meglio")
  await expect.poll(async () => elena.url().includes("/help")).toBe(false)
  await sent(elena)
  expect((await notes()).at(-1)).toBe("better")
  await elena.goto(`/plant/${pothos}`)
  await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).waitFor()
})
