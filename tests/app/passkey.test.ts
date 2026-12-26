import type { CDPSession, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { type House, inside, openHouse, SETUP } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.device("computer")).page
  await elena.request.post("/api/home", { data: { setup: SETUP, name: "Elena", device: "Computer", lang: "it" } })
}, 60_000)
afterAll(async () => { await house?.close() })

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
/** An Android phone with a fingerprint reader, just in from an invitation. `finger` says whose finger is on it. */
async function phone(name: string, reader = true) {
  const { page, context, errors } = await house.device("android")
  let cdp: CDPSession | undefined, authenticatorId = ""
  if (reader) {
    cdp = await context.newCDPSession(page)
    await cdp.send("WebAuthn.enable")
    authenticatorId = (await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })).authenticatorId
  } else await page.addInitScript(() => { PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => false })
  const r = await elena.request.post("/api/invite", { data: { name, role: "adult" } })
  await page.goto(new URL(((await r.json()) as { link: string }).link).pathname)
  await button(page, "Entra").click()
  await button(page, "Installa l'app").waitFor()
  return { page, context, errors, finger: (right: boolean) => cdp!.send("WebAuthn.setUserVerified", { authenticatorId, isUserVerified: right }) }
}
const reader = (p: Page) => p.getByRole("switch", { name: "Entra con impronta o volto" })

test("switched on, the finger is enough to come back", async () => {
  const { page, context, errors } = await phone("Bruno")
  expect(await reader(page).getAttribute("aria-checked")).toBe("false")
  await reader(page).click()
  await page.locator('[role=switch][aria-checked="true"]').waitFor()
  await context.clearCookies()
  await page.goto("/")
  await button(page, "Entra con impronta o volto").click()
  expect(await inside(page)).toBe("Bruno")
  expect(errors).toEqual([])
})

test("when the finger does not work, the PIN does", async () => {
  const { page, context, finger } = await phone("Marta")
  await reader(page).click()
  await page.locator('[role=switch][aria-checked="true"]').waitFor()
  const { pin } = (await (await page.request.post("/api/pin", { data: {} })).json()) as { pin: string }
  await context.clearCookies()
  await finger(false)
  await page.goto("/")
  await button(page, "Entra con impronta o volto").click()
  await page.getByText("Non ha funzionato. Usa un PIN.").waitFor()
  await button(page, "Usa un PIN").click()
  await page.getByLabel("PIN di 6 cifre").fill(pin)
  await button(page, "Entra").click()
  expect(await inside(page)).toBe("Marta")
})

test("refusing the phone's question leaves it off, and nothing is lost", async () => {
  const { page, finger, context } = await phone("Paolo")
  await finger(false)
  await reader(page).click()
  await page.waitForTimeout(500)
  expect(await reader(page).getAttribute("aria-checked")).toBe("false")
  await finger(true)
  await reader(page).click()
  await page.locator('[role=switch][aria-checked="true"]').waitFor()
  // and off again
  await reader(page).click()
  await page.locator('[role=switch][aria-checked="false"]').waitFor()
  await context.clearCookies()
  await page.goto("/")
  await page.getByLabel("PIN di 6 cifre").waitFor()
})

test("a phone without a reader is not asked", async () => {
  const { page } = await phone("Sara", false)
  await page.waitForTimeout(300)
  expect(await reader(page).count()).toBe(0)
})
