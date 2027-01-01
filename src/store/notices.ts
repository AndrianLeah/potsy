// What Today warns of now: the rows of the weather and of new plants in words, and of all the others which they are, for what is drawn over the page (src/storm).
import { computed } from "vue"
import { waits } from "../../shared/away.ts"
import { DAY, isoDay } from "../../shared/day.ts"
import { isNight, readHours } from "../../shared/hours.ts"
import { type Kind, type Notice, WAITS } from "../../shared/notices.ts"
import type { Change, Plant } from "../../shared/types.ts"
import { warnings, type Weathered } from "../../shared/warnings.ts"
import { device } from "../device.ts"
import type { IconName } from "../parts/icons.ts"
import { words } from "../warned.ts"
import { listed } from "../when.ts"
import { lang, t } from "../words/index.ts"
import { asks, phase, trip } from "./away.ts"
import { say } from "./done.ts"
import { toFeed } from "./feed.ts"
import { news as crops } from "./garden.ts"
import { answers, home, now, places, plants, sky, when } from "./home.ts"
import { house } from "./house.ts"
import { saved } from "./keep.ts"
import { news as jobs } from "./month.ts"
import { reminders } from "./push.ts"
import { roundFrom, toLook } from "./round.ts"
import { session } from "./session.ts"
import { failing, heard, online } from "./sync.ts"
import { looks, spared, today } from "./today.ts"
import { due } from "./trouble.ts"
import { news as version } from "./version.ts"

export const names = (of: readonly Plant[]): string => listed(lang, of.map((p) => p.name), t.count.more)
/** Nobody goes out to look at leaves in the dark. */
export const dark = computed(() => isNight(now.value, sky.value.clock))

const ICONS: Record<Weathered, IconName> = { cold: "cold", chill: "cold", hail: "hail", wind: "wind", heat: "today", rain: "rain", soak: "rain", snow: "cold", after: "leaf", blight: "leaf", fresh: "insect", inside: "home" }

/** What stands on the whole page: what to do, without the names of the plants, which have their photos there. */
export interface Said { title: string; lead: string; plants: Plant[] }
/** Each of those sentences ends with the names. */
const lead = (of: (names: string) => string) => of("").replace(/[\s:\uFF1A]+$/u, "")

/** One row. `done`: what notes, for everyone, that it was seen to; `found`: what to say when there is something on a leaf, and which part of the signs to open. */
export interface Warned extends Notice { kind: Weathered; icon: IconName; title: string; detail: string; plants: Plant[]; done?: () => Change[]; found?: { say: string; part?: string } }
const hours = computed(() => readHours(home.value?.hours))
const byPlace = computed(() => new Map(places.value.map((p) => [p.id, p])))
const all = computed((): Warned[] =>
  warnings({ plants: plants.value, places: byPlace.value, answers: answers.value, sky: sky.value, spared: spared(today.value), now: now.value, ...(hours.value && { hours: hours.value }) })
    .filter((w) => !(dark.value && WAITS.has(w.kind) && hours.value)).map((w) => {
      const [title, detail] = words(w, t, when, names(w.plants)), { kind } = w, cold = kind === "cold" || kind === "chill"
      const open = kind === "heat" || kind === "rain" || (kind === "snow" && w.moment !== undefined)
      return {
        kind, id: w.id, icon: ICONS[kind], title, detail, plants: w.plants,
        ...(!open && { done: () => { const at = Date.now(); return w.plants.map((p) => say(p.id, "seen", cold ? undefined : kind, at)[0]) } }),
        ...(kind === "blight" ? { found: { say: t.warn.blightFound } } : kind === "fresh" || kind === "inside" ? { found: { say: t.round.found, part: "insects" } } : {}),
      }
    }))
const AS: readonly Weathered[] = ["cold", "chill", "heat", "rain", "hail", "wind", "soak", "snow", "after", "blight"]
/** The rows of the weather, always in the same order. */
export const weather = computed(() => AS.flatMap((kind) => all.value.filter((w) => w.kind === kind)))
/** Nobody is asked for what can wait while they pack, or are away. */
export const quiet = computed(() => phase.value === "eve" || phase.value === "away")
export const toMind = computed(() => (quiet.value ? [] : all.value.filter((w) => w.kind === "fresh" || w.kind === "inside")))

/** On the evening before a holiday, those that as they are now would not last until the return: the same as in the reminder of that evening. */
export const dry = computed(() => (phase.value === "eve" ? [...looks.value.values()].filter((l) => !l.said && (l.due <= today.value || (!waits(l.plant) && l.due < trip.value!.to))).map((l) => l.plant) : []))
const adult = computed(() => session.me?.role === "adult")
export const wasAway = computed(() => asks.value && adult.value)
export const offHere = computed(() => device !== "computer" && reminders.value !== "on" && plants.value.length > 0 && house.member.get(session.me?.id ?? "")?.remind === 1)
/** A night may fail, three in a row need someone. What this phone knew before it was opened does not count. */
export const copyStopped = computed(() => adult.value && heard.value > 0 && !!home.value?.copied && heard.value - home.value.copied > 3 * DAY)

/** Each row that is a warning, as it stands on the page: the same again has the same id. The words only for those that cover the page. */
export const notices = computed((): (Notice & Partial<Said>)[] => {
  const day = isoDay(today.value), one = (is: boolean, kind: Kind, id: string | number = "") => (is ? [{ kind, id: `${kind} ${id}`.trim() }] : [])
  const ids = (of: readonly Plant[]) => of.map((p) => p.id).sort().join(" ")
  return [
    ...one(!online.value || failing.value, saved.value ? "offline" : "unsaved", day),
    ...one(wasAway.value, "back", home.value?.away_to ?? ""),
    ...(!wasAway.value && phase.value === "eve" ? [{ kind: "leave" as const, id: `leave ${day}`, title: t.leaving, lead: dry.value.length ? lead(t.waterBefore) : t.awayQuiet, plants: dry.value }] : []),
    ...weather.value.map(({ kind, id, title, detail, plants }) => { const names = kind === "hail" ? t.warn.hailDo : kind === "cold" || kind === "chill" ? t.shelter : undefined; return { kind, id, title, lead: names ? lead(names) : detail, plants: names ? plants : [] } }),
    ...one(!quiet.value && toFeed.value.length > 0, "feed", ids(toFeed.value)),
    ...crops.value.flatMap((n) => [...one(n.pick.length > 0, "pick", `${n.place.id} ${ids(n.pick)}`), ...one(!n.pick.length, "plant", `${n.place.id} ${ids(n.out)}`)]),
    ...one(!quiet.value && jobs.value !== "", "month", day.slice(0, 7)),
    ...one(!quiet.value && toLook.value, "bugs", roundFrom.value),
    ...toMind.value,
    ...due.value.flatMap(({ plant, is, next }) => one(true, next ? "cure" : "better", `${plant.id} ${is.cause} ${is.at} ${next ? `${next.step.do} ${next.nth}` : ""}`)),
    ...one(offHere.value, "off"),
    ...one(copyStopped.value, "copy", home.value?.copied ?? 0),
    ...one(!!version.value, "version", version.value),
  ]
})
