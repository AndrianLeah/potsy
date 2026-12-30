import { globSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"

test("how a change gets its number is written once: whoever writes it again may write it differently", () => {
  const where = globSync("server/*.ts").filter((path) => /SET rev = rev \+ 1|\(SELECT rev FROM counter\)/.test(readFileSync(path, "utf8"))).map((path) => path.replaceAll("\\", "/"))
  expect(where).toEqual(["server/count.ts"])
})
