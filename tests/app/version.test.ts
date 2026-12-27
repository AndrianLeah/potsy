import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import pkg from "../../package.json"
import { button, copies as says, type House, look, openHouse } from "./house.ts"

let house: House
beforeAll(async () => { house = await openHouse(); await house.person("Elena") }, 60_000)
afterAll(async () => { await house?.close() })

const notice = (page: Page, v = "98.0.0") => page.getByRole("link", { name: `La versione ${v} di Potsy è uscita` })

test("Settings says which version this is", async () => {
  const { page } = await house.person("Bruno", { role: "young" })
  await page.goto("/settings")
  expect(await page.locator(".fact", { hasText: "Versione" }).locator("b").textContent()).toBe(pkg.version)
})

test("an adult reads on Today that a newer one is out, closes it, and still finds it in Settings", async () => {
  const { page, errors } = await house.person("Elena")
  await look(page)
  expect(await notice(page).count()).toBe(0)
  await says(page, { newest: "98.0.0" }); await look(page)
  await notice(page).waitFor()
  expect(await notice(page).getAttribute("href")).toBe("https://andrianleah.github.io/potsy/#update")
  expect(await notice(page).getAttribute("target")).toBe("_blank")
  await button(page, "Chiudi").click()
  await expect.poll(() => notice(page).count()).toBe(0)
  await page.reload(); await page.locator("nav").waitFor(); await look(page)
  expect(await notice(page).count()).toBe(0)
  await page.goto("/settings")
  await notice(page).waitFor()
  // the next one is news again
  await says(page, { newest: "98.0.1" }); await page.goto("/"); await look(page)
  await notice(page, "98.0.1").waitFor()
  expect(errors).toEqual([])
})

test("nobody hears of the version they have, nor a young person of any", async () => {
  const { page } = await house.person("Elena")
  await says(page, { newest: pkg.version }); await look(page)
  await page.waitForTimeout(200)
  expect(await page.getByText("di Potsy è uscita").count()).toBe(0)
  const { page: young } = await house.person("Marta", { role: "young" })
  await says(young, { newest: "98.0.0" }); await look(young)
  await young.waitForTimeout(200)
  expect(await notice(young).count()).toBe(0)
  await young.goto("/settings"); await young.getByLabel("Lingua").waitFor()
  expect(await notice(young).count()).toBe(0)
})
