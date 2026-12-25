// Draws design/icon.svg at the sizes phones ask for: node scripts/icons.mjs
import { readFileSync } from "node:fs"
import { chromium } from "playwright-core"

const svg = readFileSync("design/icon.svg", "utf8"), browser = await chromium.launch({ channel: "chrome", headless: true })
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${svg}`)
  await page.screenshot({ path: `public/icons/${size}.png` })
}
await browser.close()
