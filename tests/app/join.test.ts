import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { LANGS } from "../../shared/langs.ts"
import { type House, openHouse, SETUP } from "./house.ts"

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
  await page.getByText("Ciao Elena").waitFor()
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
  await page.getByText("Ciao Bruno B").waitFor()
  await page.reload()
  await page.getByText("Ciao Bruno B").waitFor()
  expect(errors).toEqual([])
})

test("the iPhone's new app asks for the PIN shown in the browser, and enters with it", async () => {
  const safari = (await house.device("iphone")).page
  await safari.goto(await invite("Marta"))
  await button(safari, "Entra").click()
  const pin = (await safari.getByTestId("pin").textContent())!.trim()
  expect(pin).toMatch(/^\d{3} \d{3}$/)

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
  await page.getByText("Ciao Marta").waitFor()
  expect(errors).toEqual([])
})

test("a computer goes straight to the app", async () => {
  const { page } = await house.device("computer")
  await page.goto(await invite("Paolo", "young"))
  await button(page, "Entra").click()
  await page.getByText("Ciao Paolo").waitFor()
  expect(path(page)).toBe("/")
})

test("opening the used link again on the same phone just opens the app, elsewhere it explains", async () => {
  const link = await invite("Sara"), { page } = await house.device("android")
  await page.goto(link)
  await button(page, "Entra").click()
  await page.getByRole("heading", { name: "Metti l'app tra le altre" }).waitFor()
  await page.goto(link)
  await page.getByText("Ciao Sara").waitFor()

  const other = (await house.device("iphone")).page
  await other.goto(link)
  await other.getByText("Questo invito è già stato usato. Chiedine uno nuovo.").waitFor()
  await button(other, "Ho un PIN").click()
  await other.getByLabel("PIN di 6 cifre").waitFor()
})

test("an expired or broken link says so, in the phone's language", async () => {
  const link = await invite("Nina"), gone = (code: string, status: number) => ({ status, json: { error: code } })
  for (const [locale, code, status, text] of [
    ["it-IT", "invite-expired", 410, "Questo invito è scaduto. Chiedine uno nuovo."],
    ["en-GB", "invite-expired", 410, "This invitation has expired. Ask for a new one."],
    ["zh-TW", "invite-used", 410, "這個邀請已經用過了。請要一個新的。"],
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
  await next.getByText("Ciao Ugo").waitFor({ timeout: 5000 })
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

test("nothing is cut and every target is large enough, on narrow phones, in all languages", async () => {
  const waiting: string[] = [...LANGS], small = { width: 320, height: 640 }
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let locale = waiting.shift(); locale; locale = waiting.shift()) {
      for (const kind of ["iphone", "android"] as const) {
        const { page, context, errors } = await house.device(kind, { locale, viewport: small })
        await page.goto(await invite("Bartolomeo"))
        await page.getByRole("textbox").waitFor()
        expect(await page.locator("html").getAttribute("lang")).toBe(locale)
        await check(page, `${kind} ${locale} invitation`)
        await page.getByRole("button").first().click()
        await page.waitForURL("**/install")
        await page.getByRole("button").first().waitFor()
        await check(page, `${kind} ${locale} install`)
        expect(errors).toEqual([])
        await context.close()
      }
      const { page, context } = await house.device("iphone", { locale, viewport: small })
      await page.goto("/")
      await page.getByRole("textbox").waitFor()
      await check(page, `${locale} sign in`)
      await context.close()
    }
  }))

  async function check(page: Page, where: string): Promise<void> {
    const wrong = await page.evaluate(() => {
      const out: string[] = [], wide = document.documentElement.clientWidth
      if (document.documentElement.scrollWidth > wide) out.push(`page ${document.documentElement.scrollWidth} wide`)
      for (const e of document.querySelectorAll<HTMLElement>("button, input, a, [role=switch]")) {
        const r = e.getBoundingClientRect()
        if (r.height < 44 || r.width < 44) out.push(`${e.textContent || e.tagName} is ${Math.round(r.width)} x ${Math.round(r.height)}`)
      }
      for (const e of document.querySelectorAll<HTMLElement>("main *")) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== "visible") out.push(`cut: ${e.textContent}`)
      // a placeholder does not wrap: measure it against its field
      const pen = document.createElement("canvas").getContext("2d")!
      for (const e of document.querySelectorAll("input")) { pen.font = getComputedStyle(e).font; if (pen.measureText(e.placeholder).width > e.clientWidth) out.push(`cut: ${e.placeholder}`) }
      return out
    })
    expect(wrong, where).toEqual([])
  }
}, 60_000)
