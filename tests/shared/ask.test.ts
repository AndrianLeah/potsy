// Which family something belongs to is decided in one place on the phone: nobody else calls the server, or keeps something under a name of their own.
import { globSync, readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { FIRST, ownName } from "../../shared/families.ts"

const files = globSync("src/**/*.{ts,vue}").map((f) => f.replaceAll("\\", "/")), having = (what: RegExp) => files.filter((f) => what.test(readFileSync(f, "utf8"))).sort()

test("only one file asks the server; the worker has its own, and the catalogue asks for files of the app", () => {
  expect(having(/\bfetch\(/)).toEqual(["src/store/catalogue.ts", "src/store/open.ts", "src/sw.ts"])
})
test("what is kept of a family has the family in its name", () => {
  expect(having(/indexedDB\.|caches\.(open|delete)\((?!mine\(|KEEP|k\))/)).toEqual(["src/store/copies.ts", "src/store/keep.ts"])
  expect(having(/localStorage\.\w+\("(photos|adding|owner)"/)).toEqual([])
})
test("the first family keeps the names of before, the others have their own, short enough for the topic of a message", () => {
  const nonni = "0b0f5b0e-1111-4111-8111-222222222222"
  expect([ownName("day", FIRST), ownName("weather", nonni)]).toEqual(["day", "weather-0b0f5b0e1111411181112222"])
  expect(ownName("weather", nonni).length).toBeLessThanOrEqual(32)
})
