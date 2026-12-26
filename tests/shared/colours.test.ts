import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

test("the phone's own bars are the colour of the page, in the light and in the dark", () => {
  const [light, dark] = [...readFileSync("src/style.css", "utf8").matchAll(/--ground: (#\w+);/g)].map((m) => m[1])
  const bars = Object.fromEntries([...readFileSync("index.html", "utf8").matchAll(/name="theme-color" content="(#\w+)" media="\(prefers-color-scheme: (\w+)\)"/g)].map((m) => [m[2], m[1]]))
  expect(bars).toEqual({ light, dark })
  // and when the look is chosen in the app
  expect(readFileSync("public/look.js", "utf8")).toContain(`{ light: "${light}", dark: "${dark}" }`)
  // Android's bar at the bottom would take this one, which has no dark twin; without it, it follows the phone
  expect(JSON.parse(readFileSync("public/app.webmanifest", "utf8"))).not.toHaveProperty("theme_color")
})
