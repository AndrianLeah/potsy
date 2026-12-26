import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { LANGS } from "../../shared/langs.ts"
import { type House, openHouse, SETUP } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.device("computer")).page
  await elena.request.post("/api/home", { data: { setup: SETUP, name: "Elena", device: "Computer", lang: "it" } })
}, 60_000)
afterAll(async () => { await house?.close() })

async function invite(name: string): Promise<string> {
  const r = await elena.request.post("/api/invite", { data: { name, role: "adult" } })
  return new URL(((await r.json()) as { link: string }).link).pathname
}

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
