// Draws app.webp, the picture of the README, from the real app with an example home in it: npx vite build, then node site/screens.ts
// The website's drawings stand in for the photos of the plants.
import { writeFileSync } from "node:fs"
import { isoDay } from "../shared/day.ts"
import { add, look, openHouse, tell, town } from "../tests/app/house.ts"
import { type PlantName, plant as drawing } from "./art.ts"

const DAY = 86_400_000, SIZE = { width: 390, height: 760 }, id = () => crypto.randomUUID()
const year = new Date().getUTCFullYear(), june = (y: number) => Date.UTC(y, 5, 10, 7, 12), NOW = june(year) < Date.now() ? june(year) : june(year - 1)
const place = { balcony: id(), living: id() }
const PLANTS: [name: string, art: PlantName, behind: string, at: keyof typeof place, set: object, last: number, every: number][] = [
  ["Basil", "basil", "#FFE08A", "balcony", { species: "Ocimum basilicum", type: "herb", pot: "medium" }, 3, 3], ["Lemon tree", "lemon", "#BFE6F5", "balcony", { species: "Citrus limon", type: "mediterranean", pot: "large" }, 6, 6], ["Daisy", "daisy", "#CDEFD6", "balcony", { species: "Leucanthemum vulgare", type: "flowers", pot: "medium" }, 1, 5],
  ["Ficus", "ficus", "#BFE6F5", "living", { species: "Ficus lyrata", type: "tropical", pot: "large" }, 9, 9], ["Cactus", "cactus", "#E89A6B", "living", { species: "Mammillaria hahniana", type: "succulent", pot: "small" }, 4, 26],
]
const house = await openHouse(), { page } = await house.person("Elena", { kind: "computer", more: { hasTouch: true, locale: "en-GB", viewport: SIZE, deviceScaleFactor: 2 } }), ids: Record<string, string> = {}
await town(page)
const all: object[] = [add("place", { name: "Balcony", kind: "balcony", faces: "S", sun: 7, rain: 0, position: 1 }, place.balcony), add("place", { name: "Living room", kind: "room", faces: "E", position: 2 }, place.living)]
const board = await house.browser.newPage({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.5 }), photos: [string, string, Buffer, Buffer][] = []
/** A photo of a drawn plant, so wide and so high. */
const photo = async (art: PlantName, behind: string, w: number, h: number) => {
  await board.setContent(`<style>body { margin: 0 } div { width: ${w}px; height: ${h}px; background: ${behind}; display: flex; justify-content: center; align-items: flex-end } .plant { height: 92%; margin-bottom: 1% } .l { fill: #5CC47C } .d { fill: #2F9A54 } .c { stroke: #3FA65A } .e { stroke: #2C8A49 } .c, .e, .stem { fill: none; stroke-linecap: round } .stem { stroke: #2F9A54 } .bloom { fill: #FF7A9C } .fruit { fill: #FFC93C }</style><div>${drawing(art)}</div>`)
  return board.locator("div").screenshot({ type: "jpeg", quality: 92 })
}
for (const [name, art, behind, at, set, last, every] of PLANTS) {
  const plant = (ids[name] = id()), shot = id()
  all.push(add("plant", { name, place: place[at], ...set }, plant), ...Array.from({ length: 14 }, (_, i) => add("answer", { plant, kind: "watered", at: NOW - (last + i * every) * DAY - i * 7_000_000 })), add("answer", { plant, kind: "fed", at: NOW - 5 * DAY }), add("answer", { plant, kind: "photo", at: NOW - 6 * DAY }, shot), { table: "plant", id: plant, set: { photo: shot } })
  photos.push([shot, plant, await photo(art, behind, 240, 240), await photo(art, behind, 900, 630)])
}
all.push({ table: "home", id: "home", set: { looked: isoDay(Math.floor(NOW / DAY) - 3) } })
for (let i = 0; i < all.length; i += 90) await tell(page, ...all.slice(i, i + 90))
for (const [shot, plant, small, full] of photos) {
  const part = (buffer: Buffer) => ({ name: "p.jpg", mimeType: "image/jpeg", buffer }), r = await page.request.put(`/api/photo/${shot}`, { multipart: { plant, at: String(NOW - 6 * DAY), small: part(small), full: part(full) } })
  if (!r.ok()) throw new Error(await r.text())
}
await page.clock.setSystemTime(NOW); await look(page)
const shots: string[] = []
const shoot = async () => { await page.waitForTimeout(900); shots.push((await page.screenshot()).toString("base64")) }
for (const path of ["/", `/today/${ids.Ficus}`, `/plant/${ids.Ficus}/help`]) {
  await page.goto(path); await page.locator("h1").first().waitFor()
  if (path.endsWith("help")) for (const answer of ["Yellow leaves", "Old and new"]) await page.getByRole("button", { name: answer, exact: true }).click()
  await shoot()
}

await board.setContent(`<style>body { margin: 0; background: #5cc47d; display: flex; justify-content: center; align-items: center; gap: 48px; height: 860px } img { width: 370px; border: 10px solid #0e2318; border-radius: 48px; box-sizing: border-box }</style>${shots.map((s) => `<img src="data:image/png;base64,${s}">`).join("")}`)
await board.waitForFunction(() => [...document.images].every((i) => i.complete))
const flat = (await board.screenshot()).toString("base64")
const webp = await board.evaluate(async (png) => {
  const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob()), c = Object.assign(document.createElement("canvas"), { width: i.width, height: i.height })
  c.getContext("2d")!.drawImage(i, 0, 0)
  return c.toDataURL("image/webp", 0.86).split(",")[1]!
}, flat)
writeFileSync(new URL("app.webp", import.meta.url), Buffer.from(webp, "base64"))
await house.close()
