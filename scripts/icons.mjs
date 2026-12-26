// Draws design/icon.svg at the sizes phones ask for: node scripts/icons.mjs
import { readFileSync } from "node:fs"
import { chromium } from "playwright-core"

const drawing = readFileSync("design/icon.svg", "utf8").replace(/^<svg[^>]*>|<\/svg>\s*$/g, ""), GROUND = "#14532C"
/** In one colour: the drawing is there, its ground and its face are holes. Android gives it the colours of the phone. */
const one = `<mask id="m">${drawing.replace(/#[0-9A-F]{6}/g, (c) => (c === GROUND ? "#000" : "#fff"))}</mask><path d="M0 0H512V512H0Z" mask="url(#m)"/>`
// Android cuts the edge of the ones it shapes itself; in the others the edge is left out, so that the pot is as large in all
const ALL = "0 0 512 512", INNER = "38 38 436 436"
const browser = await chromium.launch({ channel: "chrome", headless: true })
for (const [name, size, box, what] of [["180", 180, INNER, drawing], ["192", 192, INNER, drawing], ["512", 512, INNER, drawing], ["shaped", 512, ALL, drawing], ["one", 512, ALL, one]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${what}</svg>`)
  await page.screenshot({ path: `public/icons/${name}.png`, omitBackground: true })
}
await browser.close()
