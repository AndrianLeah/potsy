// How the lines of sources.tsv become one value for each plant: the rules are in docs/plans/9-care-sources.md.

export interface Joined { is: string; /** Its sources do not agree: the careful one stands. */ apart?: true; /** Only one source says it. */ alone?: true }

/** What a source may say, from the most careful to the least. */
const KIND = ["dry", "normal", "thirsty"], PETS = ["toxic", "safe"], MINDS = ["minds", "bears"]
/** The days between two feeds that the app knows. */
const STEPS = [7, 14, 30, 60, 90, 365]
/** From the most sun to the least; much light without sun is the careful one: it burns no plant and starves none. */
const LIGHT = ["sun", "part", "bright", "half", "low"], MILD = LIGHT.indexOf("bright")
/** British ratings, and what American pages say of frost, in degrees: a range is taken at its warm end. */
const COLD: Record<string, number> = { H1a: 15, H1b: 15, H1c: 10, H2: 5, H3: 1, H4: -5, H5: -10, H6: -15, H7: -20, "killed by frost": 5, "light frost": 0 }

/** Below how many degrees a pot is not safe any more: it leaves the roots two American zones less protected, 11 degrees. */
export function degrees(says: string): number | undefined {
  const zone = /^zone (\d+)([ab])$/.exec(says), is = /^(-?[\d.]+) °C$/.exec(says)
  const at = zone ? (((Number(zone[1]) - 1) * 10 + (zone[2] === "b" ? 5 : 0) - 60 - 32) * 5) / 9 + 11 : is ? Number(is[1]) : COLD[says]
  return at === undefined ? undefined : Math.max(-20, Math.round(at)) + 0
}

/** The months from one to the other, also across the new year. */
const months = ([from, to]: number[]): number[] => Array.from({ length: ((to! - from! + 12) % 12) + 1 }, (_, i) => ((from! - 1 + i) % 12) + 1)
/** Between two months of the year, at most half of it. */
const between = (a: number, b: number): number => { const d = Math.abs(a - b); return Math.min(d, 12 - d) }

/** `near`: how many steps between two of them are still the same thing said in other words. */
function pick(value: string, says: string[], order: string[], near = 0): Joined {
  const at = says.map((s) => order.indexOf(s)), first = at[0]!
  const strange = says.find((s) => !order.includes(s))
  if (strange !== undefined) throw new Error(`${value}: nobody knows what "${strange}" is`)
  if (at.every((i) => Math.abs(i - first) <= near)) return { is: says[0]! }
  if (order !== LIGHT) return { is: order[Math.min(...at)]!, apart: true }
  const sunny = at.some((i) => i < MILD), dark = at.some((i) => i > MILD)
  const is = sunny && dark ? Math.min(...at.filter((i) => i > MILD)) : at.reduce((a, b) => (Math.abs(b - MILD) < Math.abs(a - MILD) ? b : a))
  return { is: LIGHT[is]!, apart: true }
}

function feed(says: string[]): Joined {
  if (says.every((s) => s === says[0])) return { is: says[0]! }
  if (says.includes("little")) return { is: "little", apart: true }
  const spans = says.map((s) => s.split("-").map(Number)), [from, to] = spans[0]!
  // two months more or less, in all, are the same season
  if (spans.every(([a, b]) => between(a!, from!) + between(b!, to!) <= 2)) return { is: says[0]! }
  const all = months(spans[0]!).filter((m) => spans.every((s) => months(s).includes(m)))
  if (!all.length) throw new Error(`feed: no month that all name, in ${says.join(" and ")}`)
  return { is: `${all[0]}-${all.at(-1)}`, apart: true }
}

function shelter(says: string[]): Joined {
  const at = says.map((s) => degrees(s) ?? Number.NaN), strange = at.findIndex((d) => Number.isNaN(d))
  if (strange >= 0) throw new Error(`shelter: nobody knows what "${says[strange]}" is`)
  if (at.every((d) => Math.abs(d - at[0]!) <= 5)) return { is: says[0]! }
  return { is: says[at.indexOf(Math.max(...at))]!, apart: true }
}

/** One value from what each of its sources says, in the order of the file: the first is the page that speaks of the plant itself. */
export function join(value: string, says: string[]): Joined {
  if (!says.length) throw new Error(`${value}: no source`)
  const is = value === "kind" ? pick(value, says, KIND)
    : value === "light" ? pick(value, says, LIGHT, 1)
      : value === "often" ? often(says)
        : value === "pets" ? pick(value, says, PETS)
          : value === "lime" || value === "salt" || value === "fluor" ? pick(value, says, MINDS)
            : value === "feed" ? feed(says) : value === "shelter" ? shelter(says) : same(value, says)
  return says.length === 1 ? { ...is, alone: true } : is
}
/** The step closest to "30" or "14-21" days. */
export function step(says: string): number {
  const [a, b = a] = says.split("-").map(Number), far = (s: number) => Math.abs(Math.log(s / ((a! + b!) / 2)))
  return STEPS.reduce((x, y) => (far(y) < far(x) ? y : x))
}
function often(says: string[]): Joined {
  const at = says.map((s) => STEPS.indexOf(step(s)))
  if (at.every((i) => Math.abs(i - at[0]!) <= 1)) return { is: says[0]! }
  return { is: says[at.indexOf(Math.max(...at))]!, apart: true }
}
function same(value: string, says: string[]): Joined {
  if (says.some((s) => s !== says[0])) throw new Error(`${value}: ${says.join(" or ")}, and nothing says which is the careful one`)
  return { is: says[0]! }
}

/** Universities and their extension services, public research, botanic gardens, the RHS, and the poison centres for what concerns pets. */
const HOSTS = /^(?:[\w-]+\.)*(?:edu|ac\.uk|gov|rhs\.org\.uk|kew\.org|extension\.org|missouribotanicalgarden\.org|pnwhandbooks\.org|fao\.org|doi\.org|petpoisonhelpline\.com|merckvetmanual\.com)$/
export function trusted(url: string): boolean {
  let at: URL
  try { at = new URL(url) } catch { return false }
  // a page its university took down is read from the archive: what counts is whose it was
  const kept = at.hostname === "web.archive.org" ? /^\/web\/\d+[a-z_]*\/(https?:\/\/.+)$/.exec(at.pathname)?.[1] : undefined
  if (at.hostname === "web.archive.org") return kept !== undefined && HOSTS.test(new URL(kept).hostname)
  return at.protocol === "https:" && HOSTS.test(at.hostname)
}
