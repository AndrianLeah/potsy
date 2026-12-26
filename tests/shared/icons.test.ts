import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

interface Icon { src: string; sizes: string; purpose?: string }
const icons = (JSON.parse(readFileSync("public/app.webmanifest", "utf8")) as { icons: Icon[] }).icons
const png = (src: string) => { const b = readFileSync(`public${src}`); return { size: `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, clear: b[25] === 6 } }

test("every icon has the size it says", () => {
  for (const i of icons) expect([i.src, png(i.src).size]).toEqual([i.src, i.sizes])
  expect(png("/icons/180.png").size).toBe("180x180")
})

test("Android finds one to shape, one in a single colour, and iPhone one", () => {
  const of = (purpose?: string) => icons.filter((i) => i.purpose === purpose)
  expect(of().map((i) => i.sizes)).toEqual(["192x192", "512x512"])
  expect(of("maskable")).toHaveLength(1)
  expect(of("monochrome")).toHaveLength(1)
  // only its transparency counts: without it, it would be a full square
  expect(png(of("monochrome")[0]!.src).clear).toBe(true)
})
