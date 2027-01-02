// All that Today can warn of: which comes first, which covers the page, and which waits for the day.
import type { Weathered } from "./warnings.ts"

export type Kind = Weathered | "leave" | "back" | "pick" | "plant" | "month" | "bugs" | "feed" | "cure" | "better" | "offline" | "unsaved" | "off" | "copy" | "version"
/** The gravest first: what can be lost tonight, then what can wait. */
export const ORDER: readonly Kind[] = ["unsaved", "cold", "hail", "wind", "chill", "heat", "leave", "back", "soak", "snow", "after", "blight", "better", "cure", "inside", "fresh", "bugs", "pick", "plant", "feed", "month", "rain", "copy", "off", "offline", "version"]
/** They cover the page until someone says Ok. */
export const FULL: ReadonlySet<Kind> = new Set(["cold", "chill", "hail", "wind", "heat", "leave"])
/** At night they are not even a row. */
export const WAITS: ReadonlySet<Kind> = new Set(["soak", "snow", "after", "blight", "heat"])
/** At night they are only a row. */
export const STILL: ReadonlySet<Kind> = new Set(["pick", "plant", "month", "bugs", "fresh", "inside", "feed", "cure", "better"])

export interface Notice { kind: Kind; /** Another thing said, another id. */ id: string }
/** The one to show now: the gravest of those not seen yet. */
export const pick = <T extends Notice>(all: readonly T[], shown: ReadonlySet<string>, night: boolean): T | undefined =>
  all.filter((n) => !shown.has(n.id) && !(night && (WAITS.has(n.kind) || STILL.has(n.kind)))).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))[0]
