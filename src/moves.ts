// What the icons of the menus do when they are tapped. The names of the parts are in parts/icons.ts.
import { move, POP } from "./effects.ts"
import type { IconName } from "./parts/icons.ts"

const still = { transform: "none" }, to = (transform: string, offset?: number): Keyframe => ({ transform, ...(offset === undefined ? {} : { offset }) })
type Part = (name: "a" | "b" | "c") => Element | null
const MOVES: Partial<Record<IconName, (part: Part) => void>> = {
  // the rays turn, the sun beats
  today(p) {
    move(p("b"), [still, to("rotate(45deg) scale(.55)", 0.3), to("rotate(135deg) scale(1.22)", 0.7), to("rotate(180deg)")], { duration: 620 })
    move(p("a"), [still, to("scale(1.35)"), to("scale(.9)"), still], { duration: 520 })
  },
  // the pin jumps and lands
  area(p) { move(p("a"), [still, { ...to("translateY(-8px)", 0.35), easing: "ease-in" }, to("translateY(1px) scale(1.14, .82)", 0.65), still], { duration: 520 }) },
  // two leaves open
  plants(p) {
    move(p("a"), [to("scale(0) rotate(50deg)"), still], { duration: 480, easing: POP })
    move(p("b"), [to("scale(0) rotate(-50deg)"), still], { duration: 480, delay: 110, easing: POP, fill: "backwards" })
  },
  // the roof lifts, the door opens
  home(p) {
    move(p("b"), [still, to("translateY(-5px) rotate(-7deg)", 0.35), to("translateY(1.4px)", 0.7), still], { duration: 480 })
    move(p("a"), [still, to("scaleY(1.06)", 0.35), to("scaleY(.9)", 0.7), still], { duration: 480 })
    move(p("c"), [still, to("scaleX(.25)", 0.4), to("scaleX(.25)", 0.65), still], { duration: 620 })
  },
  add(p) { move(p("a"), [still, to("rotate(-25deg) scale(.8)", 0.25), to("rotate(200deg) scale(1.2)", 0.7), to("rotate(180deg)")], { duration: 520 }) },
  // the plant on the railing sways
  balcony(p) { move(p("a"), [still, to("rotate(-20deg)"), to("rotate(16deg)"), to("rotate(-8deg)"), still], { duration: 640 }) },
  // someone sits on the sofa
  room(p) { move(p("a"), [still, to("scale(1.1, .74)", 0.3), to("scale(.95, 1.12)", 0.6), still], { duration: 460 }) },
  garden(p) { (["a", "b"] as const).forEach((k, i) => move(p(k), [to("scale(0)"), still], { duration: 480, delay: i * 130, easing: POP, fill: "backwards" })) },
  // the seed drops into the furrow
  sow(p) { move(p("a"), [to("translateY(-7px)"), to("translateY(3px) scaleY(.9)", 0.6), still], { duration: 480 }) },
  // one more thing done
  month(p) { move(p("a"), [to("scale(0)"), still], { duration: 420, easing: POP }) },
  // the suitcase hops off
  away(p) { move(p("a"), [still, to("translateY(-4px) rotate(-6deg)", 0.35), to("translateY(1px)", 0.7), still], { duration: 480 }) },
  family(p) { (["a", "b"] as const).forEach((k, i) => move(p(k), [still, to("translateY(-5px)"), still], { duration: 340, delay: i * 140 })) },
  settings(p) {
    move(p("a"), [still, to("translateX(-7px)"), still], { duration: 560 })
    move(p("b"), [still, to("translateX(7px)"), still], { duration: 560 })
  },
}
/** Plays the move of the icon inside `where`. */
export function play(name: IconName, where: Element | null | undefined): void {
  const svg = where?.querySelector("svg")
  if (svg) MOVES[name]?.((part) => svg.querySelector(`.${part}`))
}
