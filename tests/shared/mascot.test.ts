import { readFileSync } from "node:fs"
import { expect, test } from "vitest"

const shapes = (path: string) => [...readFileSync(path, "utf8").matchAll(/ (?:d|cx|cy|r)="([^"]+)"/g)].map((m) => m[1]!)
test("the pot in the menu is the one of the app's icon", () => {
  // all but the line that parts the leaves from the pot, which there is the colour of the square
  expect(shapes("src/parts/Mascot.vue")).toEqual(shapes("design/icon.svg").filter((d) => d !== "M100 268H412"))
})
