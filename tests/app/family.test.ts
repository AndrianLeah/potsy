import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { button, type House, inside, look, openHouse, tab } from "./house.ts"

let house: House, elena: Page, bruno: Page, paolo: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page
  bruno = (await house.person("Bruno", { kind: "iphone" })).page
  paolo = (await house.person("Paolo", { kind: "iphone", role: "young" })).page
}, 60_000)
afterAll(async () => { await house?.close() })

const path = (p: Page) => new URL(p.url()).pathname
async function family(p: Page): Promise<void> { await tab(p, "Casa").click(); await p.getByRole("link", { name: /^Famiglia/ }).click(); await p.getByRole("heading", { name: "Famiglia" }).waitFor() }
const row = (p: Page, name: string) => p.locator(".row", { has: p.getByText(name, { exact: true }) })

test("an invitation waits in the list, gets a new link, and can be withdrawn", async () => {
  await family(elena)
  await button(elena, "Invita qualcuno").click()
  await elena.getByLabel("Il suo nome").fill("Marta")
  await button(elena, "Crea il link").click()
  const link = elena.locator(".link"), first = (await link.textContent())!
  await row(elena, "Marta").getByText("Invito in attesa, ancora 7 giorni").waitFor()

  await row(elena, "Marta").getByRole("button").click()
  await elena.getByText("Il link mandato prima smette di funzionare.").waitFor()
  await button(elena, "Nuovo link").click()
  await expect.poll(async () => link.textContent()).not.toBe(first)
  const guest = (await house.device("iphone")).page
  await guest.goto(new URL(first).pathname)
  await guest.getByText("Questo invito non esiste", { exact: false }).waitFor()
  await guest.goto(new URL((await link.textContent())!).pathname)
  await guest.getByText("Elena ti ha invitato", { exact: false }).waitFor()

  await row(elena, "Marta").getByRole("button").click()
  await button(elena, "Ritira l'invito").click()
  await row(elena, "Marta").waitFor({ state: "detached" })
  // the link that lets nobody in is not left there to be sent
  expect(await link.count()).toBe(0)
  await guest.reload()
  await guest.getByText("Questo invito non esiste", { exact: false }).waitFor()
})

test("an adult makes a PIN for someone, and signs out the phone they lost", async () => {
  const pc = (await house.person("Bruno", { kind: "computer" })).page
  await family(elena)
  await row(elena, "Bruno").getByRole("link").click()
  await elena.getByRole("heading", { name: "Bruno" }).waitFor()
  await row(elena, "iPhone").getByText("Usato oggi").waitFor()
  await row(elena, "Computer").waitFor()

  await button(elena, "PIN per Bruno").click()
  const pin = (await elena.getByText(/^\d{3} \d{3}$/).textContent())!, fresh = (await house.device("iphone")).page
  await fresh.goto("/enter")
  await fresh.getByLabel("PIN di 6 cifre").fill(pin)
  await fresh.getByLabel("PIN di 6 cifre").press("Enter")
  await expect.poll(() => path(fresh)).not.toBe("/enter")

  await elena.reload()
  await row(elena, "Computer").getByRole("button", { name: "Scollega" }).click()
  await elena.getByText("Per rientrare servirà un PIN.").waitFor()
  await button(elena, "Lascia").click()
  await row(elena, "Computer").getByRole("button", { name: "Scollega" }).click()
  await elena.locator("dialog").getByRole("button", { name: "Scollega", exact: true }).click()
  await row(elena, "Computer").waitFor({ state: "detached" })
  await look(pc)
  await pc.waitForURL("**/enter")
  await look(bruno)
  expect(await inside(bruno)).toBe("Bruno")
})

test("one's own page has the devices one is in with, and the one in the hand cannot be signed out there", async () => {
  await family(elena)
  await row(elena, "Elena").getByRole("link").click()
  await row(elena, "Android").getByText("Quello che stai usando").waitFor()
  expect(await button(elena, "Scollega").count()).toBe(0)
  expect(await button(elena, "Togli dalla famiglia").count()).toBe(0)
  expect(await button(elena, "PIN per un altro telefono").count()).toBe(1)
})

test("a young person sees everyone, but opens only themselves", async () => {
  await family(paolo)
  await row(paolo, "Elena").waitFor()
  expect(await row(paolo, "Elena").getByRole("link").count()).toBe(0)
  expect(await button(paolo, "Invita qualcuno").count()).toBe(0)
  await row(paolo, "Paolo").getByRole("link").click()
  await row(paolo, "iPhone").getByText("Quello che stai usando").waitFor()
  expect(await button(paolo, "Togli dalla famiglia").count()).toBe(0)
  const { id } = (await (await elena.request.get("/api/me")).json()) as { id: string }
  await paolo.goto(`/family/${id}`)
  await expect.poll(() => path(paolo)).toBe("/family")
})

test("without a network it says so, and everyone is still in the list", async () => {
  await family(elena)
  await elena.context().setOffline(true)
  await row(elena, "Bruno").getByRole("link").click()
  await elena.getByText("Non c'è rete", { exact: false }).waitFor()
  await elena.context().setOffline(false)
})

test("a removed person is out, and gone from every list", async () => {
  await family(elena)
  await row(elena, "Bruno").getByRole("link").click()
  await button(elena, "Togli dalla famiglia").click()
  await elena.getByText("Togliere Bruno?").waitFor()
  await elena.getByText("Quello che ha fatto resta.", { exact: false }).waitFor()
  await elena.waitForTimeout(600)
  await button(elena, "Togli").click()
  await expect.poll(() => path(elena)).toBe("/family")
  await row(elena, "Bruno").waitFor({ state: "detached" })
  await look(bruno)
  await bruno.waitForURL("**/enter")
  await family(paolo); await look(paolo)
  await row(paolo, "Bruno").waitFor({ state: "detached" })
})
