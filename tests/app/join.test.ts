import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { hash } from "../../server/token.ts"
import { type House, inside, openHouse, SETUP } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => { house = await openHouse() }, 60_000)
afterAll(async () => { await house?.close() })

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
const path = (p: Page) => new URL(p.url()).pathname
async function invite(name: string, role = "adult"): Promise<string> {
  const r = await elena.request.post("/api/invite", { data: { name, role } })
  return new URL(((await r.json()) as { link: string }).link).pathname
}

test("the first person creates the home with the setup code", async () => {
  const { page, errors } = await house.device("android")
  elena = page
  await page.goto("/")
  await button(page, "Crea una casa nuova").click()
  await page.getByLabel("Il tuo nome").fill("Elena")
  await page.getByLabel("Codice di avvio").fill("a-wrong-setup-code")
  await button(page, "Crea la casa").click()
  await page.getByText("Il codice di avvio non è giusto").waitFor()
  await page.getByLabel("Codice di avvio").fill(SETUP)
  await button(page, "Crea la casa").click()
  await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await button(page, "Continua nel browser").click()
  expect(await inside(page)).toBe("Elena")
  expect(errors).toEqual([])
})

test("an invited person opens the link, writes their name and is in", async () => {
  const { page, errors } = await house.device("iphone")
  await page.goto(await invite("Bruno"))
  await page.getByText("Elena ti ha invitato alle piante di casa.").waitFor()
  expect(await page.getByLabel("Il tuo nome").inputValue()).toBe("Bruno")
  await page.getByLabel("Il tuo nome").fill("Bruno B")
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Vuoi gli avvisi?" }).waitFor()
  await button(page, "Continua nel browser").click()
  expect(await inside(page)).toBe("Bruno B")
  await page.reload()
  expect(await inside(page)).toBe("Bruno B")
  expect(errors).toEqual([])
})

test("the iPhone's new app asks for the PIN shown in the browser, and enters with it", async () => {
  const safari = (await house.device("iphone")).page
  await safari.goto(await invite("Marta"))
  await button(safari, "Entra").click()
  const pin = (await safari.getByText(/^\d{3} \d{3}$/).textContent())!

  // the app on the Home Screen has a memory of its own: a new device, for the server
  const { page, errors } = await house.device("iphone")
  await page.goto("/")
  expect(await button(page, "Crea una casa nuova").count()).toBe(0)
  const field = page.getByLabel("PIN di 6 cifre")
  expect(await field.getAttribute("inputmode")).toBe("numeric")
  await field.fill("12")
  await button(page, "Entra").click()
  await page.getByText("Questo PIN non è giusto").waitFor()
  await field.fill(pin)
  await field.press("Enter")
  expect(await inside(page)).toBe("Marta")
  expect(errors).toEqual([])
})

test("a computer goes straight to the app", async () => {
  const { page } = await house.device("computer")
  await page.goto(await invite("Paolo", "young"))
  await button(page, "Entra").click()
  expect(await inside(page)).toBe("Paolo")
  expect(path(page)).toBe("/")
})

test("opening the used link again on the same phone just opens the app, elsewhere it explains", async () => {
  const link = await invite("Sara"), { page } = await house.device("android")
  await page.goto(link)
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await page.goto(link)
  expect(await inside(page)).toBe("Sara")

  const other = (await house.device("iphone")).page
  await other.goto(link)
  await other.getByText("Questo invito è già stato usato. Chiedine uno nuovo.").waitFor()
  await button(other, "Ho un PIN").click()
  await other.getByLabel("PIN di 6 cifre").waitFor()
})

test("someone who is in reads why an invitation is over, and goes on into the app", async () => {
  const { page } = await house.device("android"), other = (await house.device("iphone")).page, [used, withdrawn] = [await invite("Nora"), await invite("Nora")]
  await page.goto(await invite("Luca")); await button(page, "Entra").click(); await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await other.goto(used); await button(other, "Entra").click(); await other.getByRole("heading", { name: "Vuoi gli avvisi?" }).waitFor()
  await elena.request.delete("/api/invite", { data: { id: await hash(withdrawn.split("/").pop()!) } })
  const reads = async (link: string, why: string) => {
    await page.goto(link)
    await page.getByRole("alert").getByText(why).waitFor()
    expect(await button(page, "Ho un PIN").count()).toBe(0)
    await button(page, "Apri l'app").click()
    expect([await inside(page), path(page)]).toEqual(["Luca", "/"])
  }
  await reads(used, "Questo invito è già stato usato. Chiedine uno nuovo.")
  await reads(withdrawn, "Questo invito non esiste. Chiedine uno nuovo.")
  // the browser has forgotten who is in, the server has not
  await page.evaluate(() => { localStorage.clear() })
  await reads(used, "Questo invito è già stato usato. Chiedine uno nuovo.")
})

test("an expired or broken link says so, in the phone's language", async () => {
  const link = await invite("Nina"), gone = (code: string, status: number) => ({ status, json: { error: code } })
  for (const [locale, code, status, text] of [
    ["it-IT", "invite-expired", 410, "Questo invito è scaduto. Chiedine uno nuovo."],
    ["en-GB", "invite-expired", 410, "This invitation has expired. Ask for a new one."],
    ["zh-TW", "invite-used", 410, "這個邀請已經用過了。請對方重新傳一個。"],
    ["sv-SE", "invite-unknown", 404, "This invitation does not exist. Ask for a new one."],
  ] as const) {
    const { page } = await house.device("iphone", { locale, serviceWorkers: "block" })
    await page.route("**/api/invite/*", (r) => r.fulfill(gone(code, status)))
    await page.goto(link)
    await page.getByText(text).waitFor()
    expect(await page.locator("html").getAttribute("lang")).toBe({ "it-IT": "it", "zh-TW": "zh-Hant" }[locale as string] ?? "en")
  }
}, 60_000)

test("without a network the link says so and tries again by itself", async () => {
  const { page, context } = await house.device("android")
  await page.goto("/")
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.goto(await invite("Lia"))
  await page.getByText("Non c'è rete").waitFor()
  await context.setOffline(false)
  await page.getByText("Elena ti ha invitato alle piante di casa.").waitFor()
})

test("the app opens without a network, also the next day", async () => {
  const { page, context, errors } = await house.device("android")
  await page.goto(await invite("Ugo"))
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.close()
  const next = await context.newPage()
  await next.goto("/")
  expect(await inside(next)).toBe("Ugo")
  expect(await next.evaluate(() => document.fonts.check("400 15px App"))).toBe(true)
  expect(errors).toEqual([])
})

test("someone removed at home is asked to enter again, once the network says so", async () => {
  const { page, context } = await house.device("android")
  await page.goto(await invite("Ivo"))
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await context.clearCookies()
  await page.goto("/")
  await page.getByLabel("PIN di 6 cifre").waitFor()
})

test("whoever is in but forgotten by the browser goes in from the old link: Safari forgets after a week", async () => {
  const link = await invite("Rita"), { page } = await house.device("iphone")
  await page.goto(link)
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Vuoi gli avvisi?" }).waitFor()
  await page.evaluate(() => { localStorage.clear() })
  await page.goto(link)
  expect(await inside(page)).toBe("Rita")
})

test("when the network drops right after entering, trying again gets in", async () => {
  const { page } = await house.device("iphone", { serviceWorkers: "block" })
  await page.goto(await invite("Gino"))
  await page.route("**/api/me", (r) => r.abort())
  await button(page, "Entra").click()
  await page.getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await page.unroute("**/api/me")
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Vuoi gli avvisi?" }).waitFor()
})

test("a first visit that loses a piece on the way says so, with a way to try again", async () => {
  const { page } = await house.device("iphone", { serviceWorkers: "block" })
  await page.route("**/assets/it-*.js", (r) => r.abort())
  await page.goto("/")
  const again = page.getByRole("link", { name: "Riprova · Try again" })
  await again.waitFor()
  await page.unroute("**/assets/it-*.js")
  await again.click()
  await page.getByLabel("PIN di 6 cifre").waitFor()
})

test("every page comes with the rules that keep other sites and scripts out", async () => {
  const { page } = await house.device("computer")
  for (const path of ["/", "/i/something", "/sw.js"]) {
    const h = (await page.request.get(path)).headers()
    expect(h["content-security-policy"], path).toContain("default-src 'self'")
    expect(h["x-content-type-options"], path).toBe("nosniff")
  }
})

test("a phone in Italian is read in Italian, also when its browser asks for pages in English first; on a computer the browser's list decides", async () => {
  for (const [kind, reads] of [["android", "it"], ["iphone", "it"], ["computer", "en"]] as const) {
    const { page, context } = await house.device(kind)
    await context.addInitScript(() => Object.defineProperty(navigator, "languages", { get: () => ["en-US", "en", "it"] }))
    await page.goto("/")
    await page.locator("h1, form").first().waitFor()
    expect([kind, await page.locator("html").getAttribute("lang")]).toEqual([kind, reads])
    await context.close()
  }
})
