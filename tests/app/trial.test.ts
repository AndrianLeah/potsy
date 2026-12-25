import type { Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { type House, openHouse, SETUP } from "./house.ts"

let house: House, elena: Page
beforeAll(async () => {
  house = await openHouse()
  const made = await house.device("android")
  elena = made.page
  await elena.request.post("/api/home", { data: { setup: SETUP, name: "Elena", device: "Android", lang: "it" } })
  await elena.goto("/")
  await elena.getByText("Ciao Elena").waitFor()
}, 60_000)
afterAll(async () => { await house?.close() })

const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
/** A photo as a phone takes it: large, lying on its side, with a note that says how to turn it. */
const photo = (p: Page) => p.evaluate(async () => {
  const c = Object.assign(document.createElement("canvas"), { width: 3000, height: 2000 }), pen = c.getContext("2d")!
  const dots = pen.createImageData(3000, 2000)
  for (let i = 0; i < dots.data.length; i++) dots.data[i] = i % 4 === 3 ? 255 : (i * 7919 + (i >> 5) * 31) % 256
  pen.putImageData(dots, 0, 0)
  const jpeg = new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9)))!.arrayBuffer())
  const turn = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]
  return Array.from(new Uint8Array([...jpeg.slice(0, 2), ...turn, ...jpeg.slice(2)]))
})

test("the first person invites from here, and the link opens on another phone", async () => {
  await button(elena, "Invita qualcuno").click()
  await elena.getByLabel("Il suo nome").fill("Paolo")
  await elena.getByRole("radio", { name: "Ragazzo" }).click()
  await button(elena, "Crea il link").click()
  const link = (await elena.getByText(/\/i\/[\w-]{43}/).textContent())!.trim()
  const { page } = await house.device("iphone")
  await page.goto(link)
  expect(await page.getByLabel("Il tuo nome").inputValue()).toBe("Paolo")
  await button(page, "Entra").click()
  await button(page, "Continua nel browser").click()
  await page.getByText("Ciao Paolo").waitFor()
  await page.getByText("Entrare dal link").locator("..").getByText("Fatto").waitFor()
  // a young person cannot invite
  expect(await button(page, "Invita qualcuno").count()).toBe(0)
  expect(await button(page, "PIN per un altro telefono").count()).toBe(1)
})

test("a photo is turned upright and shrunk, and stays on the phone", async () => {
  const { page, errors } = await house.device("android")
  await page.goto("/enter")
  await elena.request.post("/api/pin", { data: {} }).then(async (r) => page.getByLabel("PIN di 6 cifre").fill(((await r.json()) as { pin: string }).pin))
  await button(page, "Entra").click()
  await page.getByText("Ciao Elena").waitFor()
  const large = Buffer.from(await photo(page)), sent: string[] = []
  expect(large.length).toBeGreaterThan(1_000_000)
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()) })
  await page.locator("input[type=file]").setInputFiles({ name: "plant.jpg", mimeType: "image/jpeg", buffer: large })
  const small = page.locator("img")
  await small.waitFor()
  const [w, h] = await small.evaluate(async (i: HTMLImageElement) => { await i.decode(); return [i.naturalWidth, i.naturalHeight] as const })
  expect(h).toBeGreaterThan(w)
  expect(h).toBeLessThanOrEqual(1600)
  await button(page, "È dritta").click()
  await page.getByText("Fare una foto").locator("..").getByText("Fatto").waitFor()
  expect(sent).toEqual([])

  const [r] = await Promise.all([page.waitForRequest("**/api/trial"), button(page, "Manda il risultato").click()])
  expect(r.postDataJSON()).toMatchObject({ system: expect.stringMatching(/^Android/), checks: { camera: expect.stringMatching(/^upright \d+ KB \d+x\d+$/) } })
  expect(Number(/(\d+) KB/.exec((r.postDataJSON() as { checks: { camera: string } }).checks.camera)![1])).toBeLessThanOrEqual(300)
  await page.getByText("Mandato").waitFor()
  expect(errors).toEqual([])
})

test("opened without a network counts, and so does a reminder that arrived", async () => {
  const { page, context } = await house.device("android")
  await page.goto("/enter")
  await elena.request.post("/api/pin", { data: {} }).then(async (r) => page.getByLabel("PIN di 6 cifre").fill(((await r.json()) as { pin: string }).pin))
  await button(page, "Entra").click()
  await page.getByText("Ciao Elena").waitFor()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    const kept = await caches.open("trial")
    await kept.put("/trial/1", new Response(JSON.stringify({ sent: Date.parse("2027-04-13T16:30:05Z"), shown: Date.parse("2027-04-13T16:30:08Z"), tapped: Date.parse("2027-04-13T16:34:05Z") })))
  })
  await context.setOffline(true)
  await page.reload()
  await page.getByText("Aprirla senza rete").locator("..").getByText("Fatto").waitFor()
  await context.setOffline(false)
  await page.getByText("Ricevere un avviso").locator("..").getByText("1", { exact: true }).waitFor()
  const [r] = await Promise.all([page.waitForRequest("**/api/trial"), button(page, "Manda il risultato").click()])
  expect((r.postDataJSON() as { checks: object }).checks).toMatchObject({ "reminder-1": "2027-04-13T16:30:05Z shown 3s tapped 240s", offline: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) })
})

test("signing out needs a network, and says so", async () => {
  const { page, context } = await house.device("android")
  await page.goto("/enter")
  await elena.request.post("/api/pin", { data: {} }).then(async (r) => page.getByLabel("PIN di 6 cifre").fill(((await r.json()) as { pin: string }).pin))
  await button(page, "Entra").click()
  await page.getByText("Ciao Elena").waitFor()
  await context.setOffline(true)
  await button(page, "Esci").click()
  await page.getByText("Non c'è rete. Riprova quando torna.").waitFor()
  await page.getByText("Ciao Elena").waitFor()
})

test("signing out leads to the PIN, and the next person does not see the last one", async () => {
  const { page } = await house.device("android")
  await page.goto("/enter")
  await elena.request.post("/api/pin", { data: {} }).then(async (r) => page.getByLabel("PIN di 6 cifre").fill(((await r.json()) as { pin: string }).pin))
  await button(page, "Entra").click()
  await button(page, "Esci").click()
  await page.getByLabel("PIN di 6 cifre").waitFor()
  await page.reload()
  await page.getByLabel("PIN di 6 cifre").waitFor()
  expect(await page.evaluate(() => localStorage.getItem("me"))).toBeNull()
})

test("an app that is signed in but remembers nothing goes straight in", async () => {
  const { page } = await house.device("iphone")
  await page.goto("/enter")
  await elena.request.post("/api/pin", { data: {} }).then(async (r) => page.request.post("/api/pin/use", { data: { ...((await r.json()) as object), device: "iPhone" } }))
  await page.goto("/")
  await page.getByText("Ciao Elena").waitFor()
})
