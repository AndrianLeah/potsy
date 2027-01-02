import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { type House, look as ask, openHouse } from "./house.ts"

let house: House
beforeAll(async () => { house = await openHouse(); await house.person("Elena") }, 60_000)
afterAll(async () => { await house?.close() })

const ground = (p: Page) => p.evaluate(() => getComputedStyle(document.body).backgroundColor)
const bars = (p: Page) => p.evaluate(() => [...document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")].filter((m) => matchMedia(m.media).matches).map((m) => m.content))
const LIGHT = "rgb(255, 255, 255)", DARK = "rgb(16, 21, 18)"
const settings = async (p: Page) => { await p.goto("/settings"); await p.getByLabel("Aspetto").waitFor() }

test("light or dark: as the device, or as chosen, from the first moment and without a network", async () => {
  const { page, context, errors } = await house.person("Bruno", { more: { colorScheme: "light" } })
  await settings(page)
  expect([await ground(page), await bars(page)]).toEqual([LIGHT, ["#FFFFFF"]])
  await page.emulateMedia({ colorScheme: "dark" })
  await expect.poll(() => ground(page)).toBe(DARK)
  expect(await bars(page)).toEqual(["#101512"])

  await page.getByLabel("Aspetto").selectOption("Chiaro")
  expect([await ground(page), await bars(page)]).toEqual([LIGHT, ["#FFFFFF"]])
  await page.emulateMedia({ colorScheme: "light" })
  await page.getByLabel("Aspetto").selectOption("Scuro")
  expect([await ground(page), await bars(page)]).toEqual([DARK, ["#101512"]])
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await page.getByLabel("Aspetto").waitFor()
  expect(await page.getByLabel("Aspetto").inputValue()).toBe("dark")
  expect([await ground(page), await bars(page)]).toEqual([DARK, ["#101512"]])
  await context.setOffline(false)

  // before the app itself has come
  const other = await context.newPage()
  await context.route("**/assets/*.js", (r) => r.abort())
  await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k) })
  await other.goto("/")
  expect(await other.locator("#app").innerHTML()).toBe("")
  expect(await ground(other)).toBe(DARK)
  await context.unroute("**/assets/*.js")
  await page.getByLabel("Aspetto").selectOption("Come il dispositivo")
  expect(await ground(page)).toBe(LIGHT)
  expect(errors).toEqual([])
})

test("without animations nothing moves; with them also where the device asks for less", async () => {
  const { page } = await house.person("Sara", { kind: "iphone" })
  const moving = () => page.evaluate(() => { const e = document.querySelector("h1")!; const a = document.createElement("i"); a.style.cssText = "transition: opacity 1s"; e.append(a); const s = getComputedStyle(a).transitionProperty; a.remove(); return s !== "none" })
  const lively = page.getByRole("switch", { name: "Animazioni" })
  await settings(page)
  expect([await lively.getAttribute("aria-checked"), await moving()]).toEqual(["true", true])
  await lively.click()
  expect([await lively.getAttribute("aria-checked"), await moving()]).toEqual(["false", false])
  await page.reload(); await lively.waitFor()
  expect([await lively.getAttribute("aria-checked"), await moving()]).toEqual(["false", false])
  await page.emulateMedia({ reducedMotion: "reduce" })
  await lively.click()
  expect([await lively.getAttribute("aria-checked"), await moving()]).toEqual(["true", true])
})

test("the language of this device: chosen, kept, and given back", async () => {
  const { page, errors } = await house.person("Ugo", { more: { locale: "de-DE" } })
  await page.goto("/settings")
  const pick = page.locator("label", { hasText: "Sprache" }).locator("select"); await pick.waitFor()
  expect(await pick.locator("option").allTextContents()).toEqual(expect.arrayContaining(["Wie das Gerät", "Italiano", "English", "Português (Brasil)", "日本語", "简体中文", "繁體中文"]))
  expect(await pick.locator("option").count()).toBe(16)
  await pick.selectOption("ja")
  await page.getByRole("heading", { name: "設定" }).waitFor()
  expect(await page.locator("html").getAttribute("lang")).toBe("ja")
  await page.goto("/")
  await page.getByRole("heading", { name: "今日", exact: true }).waitFor()
  await page.goto("/settings")
  await page.locator("label", { hasText: "言語" }).locator("select").selectOption("")
  await page.getByRole("heading", { name: "Einstellungen" }).waitFor()
  await ask(page)
  expect(errors).toEqual([])
})
