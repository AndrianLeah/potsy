import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { add, button, type House, inside, look, openHouse, tab, tell } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse(); elena = (await house.person("Elena")).page }, 60_000)
afterAll(async () => { await house?.close() })

const row = (p: Page, title: string) => p.getByRole("link").filter({ has: p.getByText(title, { exact: true }) })
const chip = (p: Page, name: string) => p.getByRole("radio", { name, exact: true })
/** Rows kept on the phone, to see what is left there. */
const kept = (p: Page) => p.evaluate(() => new Promise<Record<string, number>>((done) => {
  const asked = indexedDB.open("potsy")
  asked.onsuccess = async () => {
    const db = asked.result, out: Record<string, number> = {}
    for (const s of db.objectStoreNames) await new Promise<void>((next) => { const r = db.transaction(s).objectStore(s).count(); r.onsuccess = () => { out[s] = r.result; next() } })
    db.close(); done(out)
  }
}))

test("a place written on one phone is on another, with where it looks, the sun and the rain", async () => {
  const bruno = await house.person("Bruno", { kind: "iphone" })
  await tab(elena, "Casa").click()
  await button(elena, "Nuovo posto").click()
  await chip(elena, "Balcone").click()
  await elena.getByLabel("Nome").fill("Balcone sud")
  await chip(elena, "Sud").click()
  await chip(elena, "6 ore").click()
  await elena.getByRole("switch", { name: "Ci piove sopra" }).click()
  await button(elena, "Aggiungi").click()
  await row(elena, "Balcone sud").getByText("0 piante, sole pieno").waitFor()

  await tab(bruno.page, "Casa").click()
  await look(bruno.page)
  await row(bruno.page, "Balcone sud").click()
  await bruno.page.getByRole("heading", { name: "Balcone sud" }).waitFor()
  await bruno.page.getByRole("button", { name: "Guarda a Sud" }).waitFor()
  await bruno.page.getByRole("button", { name: "Sole diretto 6 ore" }).waitFor()
  expect(await bruno.page.getByRole("switch", { name: "Ci piove sopra" }).getAttribute("aria-checked")).toBe("true")

  // changed in one tap there, seen here
  await bruno.page.getByRole("button", { name: "Guarda a Sud" }).click()
  await chip(bruno.page, "Ovest").click()
  await bruno.page.getByRole("button", { name: "Guarda a Ovest" }).waitFor()
  await look(bruno.page)
  await look(elena)
  await row(elena, "Balcone sud").click()
  await elena.getByRole("button", { name: "Guarda a Ovest" }).waitFor()
  await button(elena, "Indietro").click()
  await row(elena, "Balcone sud").waitFor()
  expect(bruno.errors).toEqual([])
})

test("a place without a name takes the name of what it is, and two of them stay apart", async () => {
  for (const name of ["Stanza", "Stanza 2"]) {
    await elena.goto("/place/new")
    await chip(elena, "Stanza").click()
    expect(await elena.getByRole("switch", { name: "Ci piove sopra" }).count()).toBe(0)
    await button(elena, "Aggiungi").click()
    await row(elena, name).waitFor()
  }
})

test("written without a network, it survives closing the app and leaves when the network returns", async () => {
  const { page, context, errors } = await house.person("Marta")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await tab(page, "Casa").click()
  await button(page, "Nuovo").click()
  await chip(page, "Giardino").click()
  await page.getByLabel("Nome").fill("Orto")
  await button(page, "Aggiungi").click()
  await row(page, "Orto").getByText("0 piante, in terra").waitFor()
  await page.close()
  const again = await context.newPage()
  await again.goto("/home")
  await row(again, "Orto").waitFor()
  await Promise.all([again.waitForResponse("**/api/sync"), context.setOffline(false)])
  await elena.goto("/home")
  await row(elena, "Orto").waitFor()
  expect(errors).toEqual([])
})

test("removing a place asks first, and its plants stay", async () => {
  const id = crypto.randomUUID()
  await tell(elena, add("place", { name: "Terrazzo", kind: "balcony", position: 9 }, id), ...["Salvia", "Timo"].map((name) => add("plant", { name, pot: "small", place: id })))
  await elena.goto("/home")
  await row(elena, "Terrazzo").getByText("2 piante").click()
  await button(elena, "Modifica").click()
  await button(elena, "Togli il posto").click()
  const ask = elena.getByRole("dialog", { name: "Togliere Terrazzo?" })
  await ask.getByText("Le sue 2 piante restano, senza posto.").waitFor()
  await button(elena, "Lascia").click()
  await ask.waitFor({ state: "hidden" })
  await button(elena, "Togli il posto").click()
  await button(elena, "Togli").click()
  await row(elena, "Balcone sud").waitFor()
  expect(await row(elena, "Terrazzo").count()).toBe(0)
  const { page } = await house.person("Bruno")
  await tab(page, "Casa").click()
  await row(page, "Orto").waitFor()
  expect(await row(page, "Terrazzo").count()).toBe(0)
})

test("a young person can change a place but sees no way to remove it, nor to invite", async () => {
  const { page } = await house.person("Paolo", { role: "young" })
  await tab(page, "Casa").click()
  await row(page, "Orto").click()
  await button(page, "Modifica").click()
  await page.getByLabel("Nome").fill("Orto grande")
  expect(await button(page, "Togli il posto").count()).toBe(0)
  await button(page, "Salva").click()
  await page.getByRole("heading", { name: "Orto grande" }).waitFor()
  await page.goto("/family")
  await page.getByText("Ragazzo, non può togliere nulla").waitFor()
  expect(await button(page, "Invita qualcuno").count()).toBe(0)
  expect(await button(page, "PIN per un altro telefono").count()).toBe(1)
})

test("the family: who is in, an invitation that opens on another phone, a PIN", async () => {
  await elena.goto("/home")
  await row(elena, "Famiglia").getByText("4 persone").click()
  for (const name of ["Elena", "Bruno", "Marta", "Paolo"]) await elena.getByText(name, { exact: true }).waitFor()
  await button(elena, "Invita qualcuno").click()
  await elena.getByLabel("Il suo nome").fill("Sara")
  await chip(elena, "Ragazzo").click()
  await button(elena, "Crea il link").click()
  const link = (await elena.getByText(/\/i\/[\w-]{43}/).textContent())!.trim()
  const { page } = await house.device("iphone")
  await page.goto(link)
  expect(await page.getByLabel("Il tuo nome").inputValue()).toBe("Sara")
  await button(page, "Entra").click()
  await button(page, "Continua nel browser").click()
  expect(await inside(page)).toBe("Sara")

  await button(elena, "PIN per un altro telefono").click()
  const pin = (await elena.getByText(/^\d{3} \d{3}$/).textContent())!
  const other = (await house.device("computer")).page
  await other.goto("/")
  await other.getByLabel("PIN di 6 cifre").fill(pin)
  await button(other, "Entra").click()
  expect(await inside(other)).toBe("Elena")
})

test("signing out needs a network, says so, and then leaves nothing on the phone", async () => {
  const { page, context } = await house.person("Ugo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await tab(page, "Casa").click()
  await row(page, "Impostazioni").click()
  await expect.poll(async () => (await kept(page)).place).toBeGreaterThan(0)
  await context.setOffline(true)
  await button(page, "Esci").click()
  await page.getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await context.setOffline(false)
  await button(page, "Esci").click()
  await page.getByLabel("PIN di 6 cifre").waitFor()
  await expect.poll(() => kept(page)).toMatchObject({ member: 0, place: 0, plant: 0, answer: 0, waiting: 0 })
  expect(await page.evaluate(() => localStorage.getItem("me"))).toBeNull()
  await page.reload()
  await page.getByLabel("PIN di 6 cifre").waitFor()
})

test("someone else who signs in on the same phone does not send what the last one left there", async () => {
  const { page, context } = await house.person("Ivo")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.goto("/place/new")
  await chip(page, "Stanza").click()
  await page.getByLabel("Nome").fill("Cantina di Ivo")
  await button(page, "Aggiungi").click()
  await row(page, "Cantina di Ivo").waitFor()
  await context.clearCookies()
  // the server closes this phone's session, and Elena takes the phone
  const { pin } = (await (await elena.request.post("/api/pin", { data: {} })).json()) as { pin: string }
  await context.setOffline(false)
  await page.getByLabel("PIN di 6 cifre").fill(pin)
  await button(page, "Entra").click()
  expect(await inside(page)).toBe("Elena")
  await tab(page, "Casa").click()
  await row(page, "Balcone sud").waitFor()
  expect(await row(page, "Cantina di Ivo").count()).toBe(0)
  await elena.goto("/home")
  await row(elena, "Balcone sud").waitFor()
  expect(await row(elena, "Cantina di Ivo").count()).toBe(0)
})
