// A holiday: which pots will not last until everyone is back, and on which days someone has to come by.
import { COMMON, type Species } from "./common.ts"
import { DAY } from "./day.ts"
import { firstDay } from "./pot.ts"
import type { Sky, Spot } from "./sky.ts"
import type { Plant } from "./types.ts"

/** A pot, and the typical days after water at which it wants to be looked at. */
export interface Thirst { id: string; ask: number; spot: Spot | undefined }
/** Cacti and succulents want no water before the others leave, unless it is their time (RHS). */
export const waits = ({ type, species }: Pick<Plant, "type" | "species">): boolean => (species && Object.hasOwn(COMMON, species) ? COMMON[species as Species].type : type) === "succulent"
/** When people water: towards evening. */
const EVENING = (DAY / 24) * 18

/** All of them are watered on the day before leaving, and again by those who come back on the day they do. As few visits as possible: whoever would not last until the next one is watered on this one. */
export function visits(pots: readonly Thirst[], leave: number, back: number, sky: Sky): { days: number[]; /** Of each pot that does not last, its days. */ of: Map<string, number[]> } {
  /** The day it is thirsty again. From the day of the return on, it can wait. */
  const next = (p: Thirst, day: number) => firstDay({ at: sky.clock.start(day) + EVENING, x: 0, lo: 0 }, p.ask, p.spot, sky, Math.max(back, day))
  // nobody comes by on the very day the others leave
  const due = new Map(pots.map((p) => [p, Math.max(next(p, leave - 1), leave + 1)])), days: number[] = [], of = new Map<string, number[]>()
  for (let day = Math.min(...due.values()); day < back; day = Math.min(...due.values())) {
    const again = new Map([...due].filter(([, d]) => d === day).map(([p]) => [p, next(p, day)])), until = Math.min(...again.values())
    for (const [p, d] of due) if (d < until) { of.set(p.id, [...(of.get(p.id) ?? []), day]); due.set(p, again.get(p) ?? next(p, day)) }
    days.push(day)
  }
  return { days, of }
}
