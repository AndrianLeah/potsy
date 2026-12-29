// How several sources become one value: by the rules of docs/plans/9-care-sources.md.
import { expect, test } from "vitest"
import { join, trusted } from "../../catalogue/join.ts"

const of = (value: string, ...says: string[]) => join(value, says)

test("one source gives its value, and stands alone", () => {
  expect(of("light", "bright")).toEqual({ is: "bright", alone: true })
})

test("two that agree give the value", () => {
  expect(of("kind", "dry", "dry")).toEqual({ is: "dry" })
  expect(of("pets", "toxic", "toxic")).toEqual({ is: "toxic" })
})

test("the first stands where the others say nearly the same", () => {
  expect(of("light", "part", "sun")).toEqual({ is: "part" })
  expect(of("often", "14", "30")).toEqual({ is: "14" })
  expect(of("feed", "3-9", "4-9")).toEqual({ is: "3-9" })
  expect(of("shelter", "zone 10a", "10 °C")).toEqual({ is: "zone 10a" })
})

test("where they do not agree the careful one stands, and it is said", () => {
  // what is toxic for one is toxic; what one says a plant minds, it minds
  expect(of("pets", "safe", "toxic")).toEqual({ is: "toxic", apart: true })
  expect(of("lime", "bears", "minds")).toEqual({ is: "minds", apart: true })
  expect(of("salt", "minds", "bears")).toEqual({ is: "minds", apart: true })
  // more plants die of too much water than of too little
  expect(of("kind", "thirsty", "normal")).toEqual({ is: "normal", apart: true })
  expect(of("kind", "normal", "dry", "normal")).toEqual({ is: "dry", apart: true })
  // much light without sun burns no plant and starves none
  expect(of("light", "low", "bright")).toEqual({ is: "bright", apart: true })
  expect(of("light", "sun", "bright")).toEqual({ is: "bright", apart: true })
  expect(of("light", "sun", "half")).toEqual({ is: "half", apart: true })
  // the warmer limit, the fewer feeds
  expect(of("shelter", "H7", "zone 9b")).toEqual({ is: "zone 9b", apart: true })
  expect(of("often", "7", "30")).toEqual({ is: "30", apart: true })
  expect(of("often", "7-14", "60")).toEqual({ is: "60", apart: true })
  expect(of("feed", "3-9", "little")).toEqual({ is: "little", apart: true })
})

test("feeding only in the months all name, also across the new year", () => {
  expect(of("feed", "3-10", "5-8")).toEqual({ is: "5-8", apart: true })
  expect(of("feed", "9-4", "11-4")).toEqual({ is: "9-4" })
  expect(of("feed", "9-4", "1-4")).toEqual({ is: "1-4", apart: true })
  expect(() => of("feed", "3-5", "9-11")).toThrow("feed")
})

test("what cannot be weighed must be the same everywhere", () => {
  expect(of("repot", "2", "2")).toEqual({ is: "2" })
  expect(() => of("repot", "2", "3")).toThrow("repot")
  expect(() => of("food", "green", "bloom")).toThrow("food")
  expect(() => of("light")).toThrow("light")
  expect(() => of("light", "shady")).toThrow("shady")
})

test("only authoritative sources count", () => {
  for (const url of ["https://plants.ces.ncsu.edu/plants/aloe-vera/", "https://www.rhs.org.uk/plants/981/aloe-vera/details", "https://ask.ifas.ufl.edu/publication/FP563", "https://doi.org/10.1080/01904160601171983", "https://web.archive.org/web/2012/http://mrec.ifas.ufl.edu/foliage/folnotes/ficus.htm", "https://pubmed.ncbi.nlm.nih.gov/39505386/"]) expect(trusted(url), url).toBe(true)
  for (const url of ["https://bloomscape.com/plant-care-guide/bird-of-paradise/", "https://www.wikipedia.org/", "https://ncsu.edu.shop.com/x", "https://web.archive.org/web/2012/http://bloomscape.com/x", "http://plants.ces.ncsu.edu/plants/aloe-vera/", "a page"]) expect(trusted(url), url).toBe(false)
})
