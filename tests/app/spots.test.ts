// Where each plant would get the right light: a row when it stands clearly wrong, and the places of the home with their verdict.
import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import type { Plant } from "../../shared/types.ts"
import { add, type House, look, openHouse, sent, tell } from "./house.ts"

// a day of June already gone, or of the year before
const june = (year: number) => Date.UTC(year, 5, 10, 8), year = new Date().getUTCFullYear(), NOW = june(year) < Date.now() ? june(year) : june(year - 1)
let house: House, elena: Page
const ids: Record<string, string> = {}, id = (name: string) => (ids[name] = crypto.randomUUID())
beforeAll(async () => {
  house = await openHouse(); elena = (await house.person("Elena")).page
  const place = (name: string, more: object, position: number) => add("place", { name, position, ...more }, id(name)), plant = (name: string, at: string, more: object) => add("plant", { name, place: ids[at], pot: "medium", ...more }, id(name))
  await tell(elena, place("Bagno", { kind: "room", faces: "N" }, 1), place("Cucina", { kind: "room", faces: "E" }, 2), place("Salotto", { kind: "room", faces: "S" }, 3), place("Terrazzo", { kind: "balcony", sun: 8 }, 4), place("Ingresso", { kind: "room" }, 5), place("Balconcino", { kind: "balcony", sun: 1 }, 6))
  await tell(elena, plant("Calatea", "Bagno", { species: "Goeppertia makoyana", type: "tropical" }), plant("Rosmarino", "Bagno", { species: "Salvia rosmarinus", type: "mediterranean" }), plant("Potos", "Cucina", { type: "climber" }), plant("Lavanda", "Balconcino", { species: "Lavandula angustifolia", type: "mediterranean" }), plant("Bosso", "Terrazzo", { type: "shrub", pot: "ground" }), plant("Felce", "Terrazzo", { type: "fern" }))
  await elena.clock.setSystemTime(NOW); await look(elena)
}, 60_000)
afterAll(async () => { await house?.close() })
const open = async (name: string) => { await elena.goto(`/plant/${ids[name]}`); await elena.getByRole("heading", { name: "Cura" }).waitFor(); await elena.waitForTimeout(600) }
const row = (title: string) => elena.locator(".page > .half .row").filter({ has: elena.getByText(title, { exact: true }) })
const sheet = () => elena.getByRole("dialog", { name: "Dove starebbe bene" })
const list = async () => Object.fromEntries((await sheet().locator(".row .words").allInnerTexts()).map((s) => s.split(/\n+/) as [string, string]))

const SLOWLY = "Da dentro casa al sole, un po' di più ogni giorno per due settimane"

test("too little light: the best place, all the others, and the move that can be taken back", async () => {
  await open("Calatea")
  await row("Troppo poca luce").getByText("Il posto giusto: Cucina, alla finestra", { exact: true }).waitFor()
  await row("Troppo poca luce").click()
  await sheet().getByText("Luce giusta: Molta, senza sole").waitFor()
  // from a room to the sun not all at once
  await sheet().getByText(SLOWLY).waitFor()
  expect(await list()).toEqual({ Cucina: "Il posto migliore, alla finestra", Salotto: "Va bene, a meno di 3 metri dalla finestra", Balconcino: "Va bene, solo con le notti calde", Bagno: "Troppo poca luce, adesso è qui", Terrazzo: "Troppo sole, solo con le notti calde", Ingresso: "Non so quanta luce c'è" })
  await sheet().getByRole("button", { name: "Spostata, Cucina, alla finestra" }).click()
  await row("Spostata, Cucina, alla finestra").waitFor(); await elena.getByText(/^Cucina, /).waitFor()
  expect(await row("Troppo poca luce").count()).toBe(0)
  await sent(elena); await elena.waitForTimeout(600)
  await elena.getByRole("button", { name: "Dove sta nella stanza alla finestra" }).waitFor()
  await row("Spostata, Cucina, alla finestra").getByRole("button", { name: "Annulla" }).click()
  await row("Troppo poca luce").waitFor(); await sent(elena)
  const { rows } = (await (await elena.request.post("/api/sync", { data: { since: 0, changes: [] } })).json()) as { rows: { plant: Plant[] } }
  expect(rows.plant.find((p) => p.id === ids.Calatea)).toMatchObject({ place: ids.Bagno, near: null })
})

test("far from the window of a bright room it is dark, and nearer in the same room it is well", async () => {
  await tell(elena, { table: "plant", id: ids.Calatea!, set: { place: ids.Salotto } }); await look(elena)
  await open("Calatea")
  expect(await row("Troppo poca luce").count()).toBe(0)
  await elena.getByRole("button", { name: "Dove sta nella stanza Non so" }).click()
  await elena.getByRole("radio", { name: "più lontano dalla finestra" }).click()
  await row("Troppo poca luce").getByText("Il posto giusto: Salotto, a meno di 3 metri dalla finestra", { exact: true }).waitFor()
  await elena.waitForTimeout(600); await row("Troppo poca luce").click()
  await sheet().getByRole("button", { name: "Spostata, Salotto, a meno di 3 metri dalla finestra" }).click()
  await elena.getByRole("button", { name: "Dove sta nella stanza a meno di 3 metri dalla finestra" }).waitFor()
  expect(await row("Troppo poca luce").count()).toBe(0)
  // on a balcony there is no window to be near to
  await open("Lavanda"); expect(await elena.getByRole("button", { name: /^Dove sta nella stanza/ }).count()).toBe(0)
  await tell(elena, { table: "plant", id: ids.Calatea!, set: { place: ids.Bagno, near: null } }); await look(elena)
})

test("what lives outside is not sent into a room; too much sun; and where it is well nothing is said", async () => {
  await open("Lavanda"); await row("Troppo poca luce").click()
  expect(await list()).toEqual({ Terrazzo: "Il posto migliore", Balconcino: "Troppo poca luce, adesso è qui" })
  expect(await sheet().getByText(SLOWLY).count()).toBe(0)
  // one that is kept indoors may stay there
  await open("Rosmarino"); await row("Troppo poca luce").click()
  expect(Object.keys(await list()).sort()).toEqual(["Bagno", "Balconcino", "Cucina", "Ingresso", "Salotto", "Terrazzo"])
  expect((await list()).Terrazzo).toBe("Il posto migliore")
  await open("Felce"); await row("Troppo sole").getByText("Il posto giusto: Cucina, alla finestra", { exact: true }).waitFor()
  await open("Potos")
  expect(await row("Troppo poca luce").count() + await row("Troppo sole").count()).toBe(0)
  // the places are one tap away all the same
  await elena.getByRole("button", { name: /^Luce/ }).click(); await sheet().getByText("Il posto migliore, adesso è qui").waitFor()
  // what grows in the ground stays there
  await open("Bosso"); expect(await elena.getByRole("button", { name: /^Luce/ }).count()).toBe(0)
})

test("in winter nothing tender is sent outside, nor what has been indoors", async () => {
  await elena.clock.setSystemTime(NOW - 150 * 86_400_000); await open("Calatea"); await row("Troppo poca luce").click()
  expect(Object.keys(await list())).toEqual(["Cucina", "Salotto", "Bagno", "Ingresso"])
  expect(await sheet().getByText(SLOWLY).count()).toBe(0)
  await open("Rosmarino"); await row("Troppo poca luce").click()
  expect(Object.keys(await list()).sort()).toEqual(["Bagno", "Cucina", "Ingresso", "Salotto"])
})

test("near the tropics a wall to the south has more sun in spring than in June: it is said then, in whole hours", async () => {
  const r = await elena.request.put("/api/town", { data: { name: "Tokyo", lat: 35.68, lon: 139.69, tz: "Asia/Tokyo" } }); expect(r.ok()).toBe(true)
  await tell(elena, add("place", { name: "Loggia", kind: "balcony", faces: "S", position: 7 }, id("Loggia")), add("plant", { name: "Felce due", place: ids.Loggia, pot: "medium", type: "fern" }, id("Felce due")))
  // the first days of April
  await elena.clock.setSystemTime(NOW - 68 * 86_400_000); await look(elena)
  await elena.goto("/home"); await elena.getByText("1 pianta, sole pieno", { exact: true }).waitFor()
  await open("Felce due"); await row("Troppo sole").waitFor()
  // the leaves dry out, on the side of the sun
  await elena.getByRole("link").filter({ hasText: "Qualcosa non va?" }).click()
  await elena.getByRole("button", { name: "Punte secche", exact: true }).click()
  await elena.getByRole("button", { name: "Continua con 1 segno", exact: true }).click()
  await elena.getByRole("heading", { name: "Com'è la terra?" }).waitFor(); await elena.waitForTimeout(600); await elena.getByRole("button").filter({ hasText: "Appena umida" }).click()
  await elena.getByRole("heading", { name: "Come sono le radici?" }).waitFor(); await elena.waitForTimeout(600); await elena.getByRole("button", { name: "Non lo so", exact: true }).click()
  await elena.getByRole("heading", { name: "Troppo sole", exact: true }).waitFor()
  await elena.getByText("Non ama il sole forte, e lì ne ha circa 9 ore.").waitFor()
})
