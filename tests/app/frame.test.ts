// A photo as one's picture: moved and enlarged on a page of its own before it is kept.
import type { Locator, Page } from "playwright-core"
import { afterAll, beforeAll, expect, test } from "vitest"
import { button, cut, type House, look, openHouse, rejoin, shows } from "./house.ts"

let house: House, elena: Page, bruno: Page, four: Buffer
beforeAll(async () => {
  house = await openHouse()
  elena = (await house.person("Elena")).page; bruno = (await house.person("Bruno", { kind: "iphone" })).page
  four = await corners(elena)
}, 60_000)
afterAll(async () => { await house?.close() })

const RED = "#c33", GREEN = "#3a3", BLUE = "#33c", YELLOW = "#cc3"
/** A photo of 900 x 600 with a colour in each corner: red and green above, blue and yellow below. */
const corners = async (p: Page) => Buffer.from(await p.evaluate(async (colours) => {
  const c = Object.assign(document.createElement("canvas"), { width: 900, height: 600 }), pen = c.getContext("2d")!
  colours.forEach((colour, i) => { pen.fillStyle = colour; pen.fillRect((i % 2) * 450, i < 2 ? 0 : 300, 450, 300) })
  return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.95)))!.arrayBuffer()))
}, [RED, GREEN, BLUE, YELLOW]))
/** The same with a note of the camera: to be turned a quarter to the right. */
const turned = (jpeg: Buffer) => Buffer.concat([jpeg.subarray(0, 2), Buffer.from("ffe100224578696600004d4d002a00000008000101120003000000010006000000000000", "hex"), jpeg.subarray(2)])
const file = (buffer: Buffer, mimeType = "image/jpeg") => ({ name: "p.jpg", mimeType, buffer })

const own = (p: Page) => p.evaluate(() => `/family/${(JSON.parse(localStorage.getItem("me")!) as { id: string }).id}`)
const large = (p: Page) => shows(p.locator(".page").first())
const area = (p: Page): Locator => p.getByRole("application"), bar = (p: Page) => p.getByRole("slider")
const zoom = async (p: Page) => Number(await bar(p).inputValue())
/** From one's own page to that of the photo. */
async function take(p: Page, photo: Buffer): Promise<void> {
  await p.goto(await own(p)); await button(p, "Cambia immagine").click()
  await p.locator("dialog input[type=file]:not([capture])").setInputFiles(file(photo))
  await p.getByRole("heading", { name: "Sposta e ingrandisci" }).waitFor()
  await area(p).locator("img").waitFor()
}
async function drag(p: Page, dx: number, dy: number): Promise<void> {
  const b = (await area(p).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up()
}
/** What is in the middle of the window. */
const middle = (p: Page) => area(p).evaluate((e) => {
  const img = e.querySelector("img")!, r = img.getBoundingClientRect(), w = e.querySelector(".window")!.getBoundingClientRect(), c = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  c.drawImage(img, ((w.x + w.width / 2 - r.x) / r.width) * img.naturalWidth, ((w.y + w.height / 2 - r.y) / r.height) * img.naturalHeight, 1, 1, 0, 0, 1, 1)
  return `#${[...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => Math.round(v / 17).toString(16)).join("")}`
})
async function use(p: Page): Promise<void> { await button(p, "Usa questa foto").click(); await p.getByRole("heading", { name: "La tua immagine" }).waitFor({ state: "detached" }); await button(p, "Cambia immagine").waitFor() }

test("a photo is moved and enlarged, and what is in the circle is what everyone sees", async () => {
  await take(elena, four)
  await bar(elena).fill("2"); await drag(elena, 900, 900)
  expect(await middle(elena)).toBe(RED)
  await use(elena)
  await expect.poll(() => large(elena)).toBe(RED)
  const kept = await elena.locator(".page .avatar img").evaluate((e: HTMLImageElement) => [e.naturalWidth, e.naturalHeight])
  expect(kept).toEqual([256, 256])
  await bruno.goto("/family"); await look(bruno)
  await expect.poll(() => shows(bruno.locator(".row", { has: bruno.getByText("Elena", { exact: true }) }))).toBe(RED)
  // the other corner
  await take(elena, four)
  await bar(elena).fill("2"); await drag(elena, -900, -900); await use(elena)
  await expect.poll(() => large(elena)).toBe(YELLOW)
})

test("one that the camera marked as turned stands upright", async () => {
  await take(elena, turned(four))
  // turned to the right, what was at the bottom left is at the top left
  await bar(elena).fill("2"); await drag(elena, 900, 900)
  expect(await middle(elena)).toBe(BLUE)
  await use(elena)
  await expect.poll(() => large(elena)).toBe(BLUE)
})

test("two fingers enlarge it, a wheel too, and without either the keys do everything", async () => {
  await take(elena, four)
  const b = (await area(elena).boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, touch = await elena.context().newCDPSession(elena)
  const fingers = (type: "touchStart" | "touchMove" | "touchEnd", apart = 0) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: apart ? [{ x: x - apart, y, id: 0 }, { x: x + apart, y, id: 1 }] : [] })
  await fingers("touchStart", 40); await fingers("touchMove", 60); await fingers("touchMove", 80); await fingers("touchEnd")
  expect(await zoom(elena)).toBeCloseTo(2, 1)
  await elena.mouse.move(x, y); await elena.mouse.wheel(0, 2000)
  await expect.poll(() => zoom(elena)).toBe(1)
  await area(elena).focus()
  for (let i = 0; i < 30; i++) await elena.keyboard.press("+")
  expect(await zoom(elena)).toBe(4)
  for (let i = 0; i < 40; i++) { await elena.keyboard.press("ArrowLeft"); await elena.keyboard.press("ArrowDown") }
  // the photo goes to the left and down: the corner at the top right comes into the window
  expect(await middle(elena)).toBe(GREEN)
  await button(elena, "Rimpicciolisci").click()
  expect(await zoom(elena)).toBeLessThan(4)
})

test("another photo can be taken in its place, and starts from the middle", async () => {
  await take(elena, four); await bar(elena).fill("3")
  await elena.locator("input[type=file]").setInputFiles(file(turned(four)))
  await expect.poll(() => area(elena).locator("img").evaluate((e: HTMLImageElement) => e.naturalHeight > e.naturalWidth)).toBe(true)
  expect(await zoom(elena)).toBe(1)
})

test("a file that is no photo is said so, on the sheet and on the page", async () => {
  const no = elena.getByRole("alert").getByText("Questa foto non si apre. Provane un'altra.")
  await elena.goto(await own(elena)); await button(elena, "Cambia immagine").click()
  await elena.locator("dialog input[type=file]:not([capture])").setInputFiles(file(Buffer.from("no photo at all")))
  await no.waitFor()
  expect(await elena.getByRole("heading", { name: "La tua immagine" }).isVisible()).toBe(true)
  await take(elena, four)
  await elena.locator("input[type=file]").setInputFiles(file(Buffer.from("no photo at all")))
  await no.waitFor()
  expect(await area(elena).locator("img").isVisible()).toBe(true)
})

test("going back leaves everything as it was, and the page alone, or for someone else, leads to the person", async () => {
  await elena.request.put("/api/picture", { data: { picture: "bee" } })
  await take(elena, four); await elena.goBack()
  await button(elena, "Cambia immagine").waitFor()
  await look(elena)
  await expect.poll(() => large(elena)).toBe("bee")
  const path = await own(elena), his = await own(bruno)
  await elena.goto(`${path}/photo`); await elena.waitForURL(`**${path}`)
  await elena.goto(`${his}/photo`); await elena.waitForURL(`**${his}`)
})

test("without a network it says so and the photo stays there, as it was moved", async () => {
  const { page, context } = await house.person("Bruno", { kind: "iphone" })
  await take(page, four); await bar(page).fill("2"); await drag(page, 900, 900)
  await cut(context)
  await button(page, "Usa questa foto").click()
  await page.getByRole("alert").getByText("Non c'è rete. Riprova quando torna.").waitFor()
  expect([await zoom(page), await middle(page)]).toEqual([2, RED])
  await rejoin(context); await use(page)
  await expect.poll(() => large(page)).toBe(RED)
  await context.close()
})

const sticker = async (p: Page) => Buffer.from(await p.evaluate(async () => {
  const c = Object.assign(document.createElement("canvas"), { width: 800, height: 800 }), pen = c.getContext("2d")!
  pen.fillStyle = "#c33"; pen.arc(400, 400, 200, 0, 7); pen.fill()
  return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => c.toBlob(r, "image/png")))!.arrayBuffer()))
}))
test("what is transparent in a picture is white, not black", async () => {
  await elena.goto(await own(elena)); await button(elena, "Cambia immagine").click()
  await elena.locator("dialog input[type=file]:not([capture])").setInputFiles(file(await sticker(elena), "image/png"))
  await button(elena, "Usa questa foto").waitFor(); await area(elena).locator("img").waitFor(); await use(elena)
  await expect.poll(() => large(elena)).toBe(RED)
  expect(await elena.locator(".page .avatar img").evaluate((e: HTMLImageElement) => { const c = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!; c.drawImage(e, 20, 128, 1, 1, 0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] })).toEqual([255, 255, 255, 255])
})

test("on a small computer all of it is on the screen at once", async () => {
  const { page, context } = await house.person("Elena", { kind: "computer", more: { viewport: { width: 1366, height: 650 } } })
  await take(page, four)
  for (const [width, height] of [[1366, 650], [1080, 716], [1536, 730]] as const) {
    await page.setViewportSize({ width, height })
    const b = (await button(page, "Usa questa foto").boundingBox())!, a = (await area(page).boundingBox())!
    expect([width, b.y + b.height <= height, a.height >= 240, await page.evaluate(() => scrollY)]).toEqual([width, true, true, 0])
  }
  // whoever uses the keyboard sees that the photo has it, also where the photo is under the edge
  await bar(page).fill("4"); await area(page).focus(); await page.keyboard.press("ArrowLeft")
  const a = (await area(page).boundingBox())!, dot = (await page.screenshot({ clip: { x: a.x + 1, y: a.y + a.height / 2, width: 1, height: 1 } })).toString("base64")
  expect(await page.evaluate(async (png) => {
    const c = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!, img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode(); c.drawImage(img, 0, 0)
    const is = [...c.getImageData(0, 0, 1, 1).data]; c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--water"); c.fillRect(0, 0, 1, 1)
    return JSON.stringify(is) === JSON.stringify([...c.getImageData(0, 0, 1, 1).data])
  }, dot)).toBe(true)
  // the browser's own keys stay the browser's
  await bar(page).fill("1"); await area(page).focus()
  expect(await area(page).evaluate((e) => [{ key: "+", ctrlKey: true }, { key: "-", metaKey: true }, { key: "ArrowLeft", altKey: true }].map((k) => e.dispatchEvent(new KeyboardEvent("keydown", { ...k, cancelable: true, bubbles: true }))))).toEqual([true, true, true])
  expect(await zoom(page)).toBe(1)
  await context.close()
})

test("a photo that takes long to open: the page comes only while someone waits for it, and shows that it is on its way", async () => {
  const { page, context } = await house.person("Bruno"), path = () => new URL(page.url()).pathname
  await page.addInitScript(() => { const open = createImageBitmap; Object.assign(window, { createImageBitmap: async (...a: Parameters<typeof open>) => { await new Promise((r) => setTimeout(r, 1000)); return open(...a) } }) })
  const mine = await own(page), choose = async () => { await page.goto(mine); await button(page, "Cambia immagine").click(); await page.locator("dialog input[type=file]:not([capture])").setInputFiles(file(four)) }
  await choose(); await page.getByRole("dialog").getByRole("button", { name: "Chiudi" }).click()
  await page.waitForTimeout(1600); expect(path()).toBe(mine)
  await choose(); await page.getByRole("dialog").getByRole("button", { name: "Rana" }).click(); await page.getByRole("dialog").waitFor({ state: "detached" })
  await page.waitForTimeout(1600); expect([path(), await large(page)]).toEqual([mine, "frog"])
  await choose(); await page.getByRole("heading", { name: "Sposta e ingrandisci" }).waitFor(); await area(page).locator("img").waitFor()
  await page.locator("input[type=file]").setInputFiles(file(turned(four)))
  await page.locator("button[aria-disabled]", { hasText: "Un'altra foto" }).waitFor()
  await page.locator("button:not([aria-disabled])", { hasText: "Un'altra foto" }).waitFor()
  await context.close()
})

test("after the page was loaded again, one step back leads out of one's own page", async () => {
  await elena.goto("/family"); await elena.getByRole("link").filter({ has: elena.getByText("Elena", { exact: true }) }).click(); await button(elena, "Cambia immagine").click()
  await elena.locator("dialog input[type=file]:not([capture])").setInputFiles(file(four)); await area(elena).locator("img").waitFor()
  const path = await own(elena)
  await elena.reload(); await elena.waitForURL(`**${path}`); await button(elena, "Cambia immagine").waitFor()
  await elena.goBack(); await elena.getByRole("heading", { name: "Famiglia", exact: true }).waitFor()
})
