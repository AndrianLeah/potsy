// The drawings of the website, made of a few shapes: a leaf, a stem, a pot. Each leaf and stem knows where it grows from, so that site.css can make it grow.
type P = readonly [number, number]
const D = Math.PI / 180, r = (n: number) => String(Math.round(n * 10) / 10), at = (...p: number[]) => p.map(r).join(" ")
/** The same plant every time: not Math.random. */
const luck = (seed: number) => (from: number, to: number) => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return from + (seed / 2_147_483_648) * (to - from) }
const grows = (x: number, y: number, late: number) => `style="transform-origin:${r(x)}px ${r(y)}px;--late:${late.toFixed(2)}"`

/** A leaf from (x, y), at an angle, so long, so wide, bent on the way; its back half darker. */
function leaf(x: number, y: number, angle: number, long: number, wide: number, bend: number, late = 0): string {
  const a = angle * D, b = a + bend * D, u: P = [Math.cos(a), Math.sin(a)], v: P = [Math.cos(b), Math.sin(b)], m: P = [x + u[0] * long / 2, y + u[1] * long / 2], e: P = [m[0] + v[0] * long / 2, m[1] + v[1] * long / 2]
  const half = (side: 1 | -1) => {
    const n: P = [u[1] * side, -u[0] * side], o: P = [v[1] * side, -v[0] * side]
    return `<path class="${side > 0 ? "l" : "d"}" d="M${at(x, y)}C${at(x + u[0] * long * .12 + n[0] * wide, y + u[1] * long * .12 + n[1] * wide, e[0] - v[0] * long * .34 + o[0] * wide * .62, e[1] - v[1] * long * .34 + o[1] * wide * .62, ...e)}Q${at(...m, x, y)}Z"/>`
  }
  return `<g class="leaf" ${grows(x, y, late)}>${half(1)}${half(-1)}</g>`
}
/** A stem that opens to a side, and where one is along it. */
function stem(x: number, y: number, side: number, long: number, spread: number, width: number, late = 0): [string, (t: number) => [number, number, number]] {
  const e: P = [x + side * long * spread, y - long], c: P = [x + side * long * .06, y - long * .5]
  return [`<path class="stem" pathLength="1" style="--late:${late.toFixed(2)}" d="M${at(x, y)}Q${at(...c, ...e)}" stroke-width="${r(width)}"/>`, (t) => [(1 - t) ** 2 * x + 2 * t * (1 - t) * c[0] + t * t * e[0], (1 - t) ** 2 * y + 2 * t * (1 - t) * c[1] + t * t * e[1], Math.atan2((1 - t) * (c[1] - y) + t * (e[1] - c[1]), (1 - t) * (c[0] - x) + t * (e[0] - c[0])) / D]]
}
const dot = (x: number, y: number, z: number, kind: string, late = 0) => `<circle class="${kind}" cx="${r(x)}" cy="${r(y)}" r="${r(z)}" ${grows(x, y, late)}/>`

function bush(long: number, stems: number, size: number, seed: number): string {
  const any = luck(seed); let out = ""
  for (const i of Array.from({ length: stems }, (_, i) => i).sort((a, b) => Math.abs(b - (stems - 1) / 2) - Math.abs(a - (stems - 1) / 2))) {
    const side = (i - (stems - 1) / 2) / ((stems - 1) / 2), l = long * (1 - .28 * Math.abs(side)) * any(.94, 1.05), late = .12 * Math.abs(side), [line, along] = stem(side * long * .05, 4, side || .08, l, .6 * Math.abs(side) + .05, long * .016, late)
    out += line
    for (const [j, t] of [.42, .62, .82].entries()) { const [x, y, a] = along(t); for (const q of [1, -1]) out += leaf(x, y, a + q * any(46, 60), l * size * (1.12 - .22 * j), l * size * .3, q * -12, late + t * .5) }
    const [x, y, a] = along(1); out += leaf(x, y, a, l * size * .9, l * size * .27, 8, late + .55)
  }
  return out
}
/** A fiddle-leaf fig: one trunk, and large leaves that open towards the end. */
function fig(long: number): string {
  const [line, along] = stem(0, 4, .3, long, .1, long * .034); let out = ""
  const LEAVES: [number, number, number][] = [[.2, -158, .5], [.24, -22, .5], [.42, -28, .56], [.46, -152, .58], [.66, -146, .56], [.7, -36, .55], [.88, -58, .5], [.9, -124, .52], [1, -88, .5]]
  for (const [t, a, k] of LEAVES) {
    const [x, y] = along(t), z = long * k, u: P = [Math.cos(a * D), Math.sin(a * D)], n: P = [-u[1], u[0]], p = (d: number, w: number): P => [x + u[0] * z * d + n[0] * z * w, y + u[1] * z * d + n[1] * z * w]
    // like a violin: narrow near the trunk, a waist, then wide
    const half = (q: 1 | -1) => `<path class="${q * Math.sign(u[0] || 1) > 0 ? "d" : "l"}" d="M${at(x, y)}C${at(...p(.14, .2 * q), ...p(.3, .2 * q), ...p(.4, .17 * q))}C${at(...p(.52, .34 * q), ...p(.98, .36 * q), ...p(1, 0))}Z"/>`
    out += `<g class="leaf" ${grows(x, y, .1 + t * .5)}>${half(1)}${half(-1)}</g>`
  }
  return line + out
}
const cactus = (z: number) => `<g class="leaf" ${grows(0, 4, .1)}><path class="c" d="M0 4V${r(-z * .8)}" stroke-width="${r(z * .3)}"/><path class="c" d="M0 ${r(-z * .38)}Q${at(z * .32, -z * .36, z * .33, -z * .62)}" stroke-width="${r(z * .14)}"/><path class="e" d="M${at(-z * .04, 0)}V${r(-z * .8)}" stroke-width="${r(z * .02)}"/></g>${dot(0, -z * .97, z * .075, "bloom", .8)}`
function daisy(long: number, heads: number, seed: number): string {
  const any = luck(seed); let out = ""
  for (let i = 0; i < heads; i++) {
    const side = heads > 1 ? (i - (heads - 1) / 2) / ((heads - 1) / 2) : 0, l = long * (1 - .2 * Math.abs(side)) * any(.97, 1.03), late = i * .08, [line, along] = stem(0, 4, side || .06, l, .5 * Math.abs(side) + .03, long * .018, late), [x, y, a] = along(.5), [hx, hy] = along(1), z = long * .15
    out += line + leaf(x, y, a + 50, l * .3, l * .09, 0, late + .3) + leaf(x, y, a - 50, l * .3, l * .09, 0, late + .3)
    out += `<g class="leaf" ${grows(hx, hy, late + .6)}>${Array.from({ length: 8 }, (_, k) => `<circle class="bloom" cx="${r(hx + Math.cos(k * 45 * D) * z * .72)}" cy="${r(hy + Math.sin(k * 45 * D) * z * .72)}" r="${r(z * .42)}"/>`).join("")}<circle class="fruit" cx="${r(hx)}" cy="${r(hy)}" r="${r(z * .44)}"/></g>`
  }
  return out
}
/** Potsy itself, 180 wide with its rim at the top; `tag` leaves room for a name. */
export const pot = (colour: string, tag = false): string => {
  const k = 180 / 284, x = (v: number) => (v - 256) * k, y = (v: number) => (v - 274) * k
  return `<g class="pot"><path fill="${colour}" d="M${at(x(135), y(300))}H${r(x(377))}L${at(x(353.3), y(408))}Q${at(x(345.5), y(438), x(313.5), y(438))}H${r(x(198.5))}Q${at(x(166.5), y(438), x(158.7), y(408))}Z"/><rect class="rim" fill="${colour}" x="-90" y="0" width="180" height="27.9" rx="8.9"/><rect fill="#fff" fill-opacity=".16" x="-90" y="0" width="180" height="27.9" rx="8.9"/>${tag ? "" : `<g class="eyes"><circle cx="${r(x(212.3))}" cy="${r(y(368))}" r="8.7"/><circle cx="${r(x(299.7))}" cy="${r(y(368))}" r="8.7"/></g><path class="mouth" d="M${at(x(234.2), y(388))}Q${at(0, y(412), x(277.9), y(388))}"/>`}</g>`
}
const TERRACOTTA = "#D97A4E", CLAY = "#F5A378", CREAM = "#E9E2D0"
const LEMONS: P[] = [[-64, 92], [36, 146], [80, 78], [-18, 60], [4, 190]]
export const PLANTS = {
  lemon: { pot: CREAM, green: () => bush(200, 5, .36, 12) + LEMONS.map(([x, y], i) => dot(x, -y, 17, "fruit", .8 + i * .08)).join("") },
  basil: { pot: TERRACOTTA, green: () => bush(196, 5, .42, 7) },
  cactus: { pot: CLAY, green: () => cactus(205) },
  ficus: { pot: TERRACOTTA, green: () => fig(178) },
  daisy: { pot: CLAY, green: () => daisy(205, 3, 6) },
} as const
export type PlantName = keyof typeof PLANTS

/** What goes in the clouds of a name or an icon: a plant in its pot, all of it in 350 by 394, standing on the last line. */
export const plant = (name: PlantName, green: string = PLANTS[name].green()): string => `<svg class="plant" viewBox="-175 -290 350 394" aria-hidden="true"><g class="green">${green}</g>${pot(PLANTS[name].pot)}</svg>`
/** The three pots of the installation: earth, a sprout, a plant. */
export const stage = (step: 0 | 1 | 2, smiles = step === 2): string => `<svg class="plant" viewBox="-175 -290 350 394" aria-hidden="true"><g class="green">${step === 0 ? `<path class="earth" d="M-74 4Q0-28 74 4Z"/><g class="seed"><ellipse cx="0" cy="-54" rx="11" ry="19" transform="rotate(28 0 -54)"/></g>` : step === 1 ? leaf(0, 6, -130, 88, 28, 12, .1) + leaf(0, 6, -50, 88, 28, -12, .2) : bush(180, 5, .42, 7)}</g>${pot(step === 1 ? CLAY : TERRACOTTA, !smiles)}</svg>`
/** The head of a plant alone, for the square beside its name. */
export const face = (name: PlantName): string => { const [x, y, w] = { lemon: [-88, -238, 176], basil: [-80, -230, 160], cactus: [-88, -218, 176], ficus: [-92, -224, 184], daisy: [-80, -230, 160] }[name]; return `<svg viewBox="${x} ${y} ${w} ${w}" aria-hidden="true"><g class="green">${PLANTS[name].green()}</g></svg>` }
export const logo = (): string => `<svg class="logo" viewBox="-100 -96 200 204" aria-hidden="true">${leaf(0, 4, -140, 118, 44, 12)}${leaf(0, 4, -40, 118, 44, -12)}${pot(CLAY)}</svg>`

/** Its spout to the left. */
export const can = (): string => `<svg viewBox="-150 -64 260 136" aria-hidden="true"><g fill="none" stroke="#2362B8" stroke-linecap="round"><path d="M-44 34L-120-34" stroke-width="16"/><path d="M-132-24L-108-46" stroke-width="14"/><path d="M48-36C118-44 118 44 50 40" stroke-width="13"/></g><path fill="#2E7DF0" d="M-46-48H46L56 56H-56Z"/><path d="M-46-48H46" stroke="#2362B8" stroke-width="10" stroke-linecap="round"/></svg>`
export const drops = (): string => `<svg class="drops" viewBox="0 0 40 150" aria-hidden="true">${[[14, 8], [26, 44], [10, 80], [24, 112]].map(([x, y], i) => `<path style="--late:${i * .18}" d="M${x} ${y}c0 0-9 13-9 20a9 9 0 0 0 18 0c0-7-9-20-9-20Z"/>`).join("")}</svg>`
export const suitcase = (): string => `<svg viewBox="-72 -92 144 144" aria-hidden="true"><path d="M-28-52V-82H28V-52" fill="none" stroke="#8E5A3C" stroke-width="9" stroke-linejoin="round"/><rect x="-68" y="-56" width="136" height="104" rx="16" fill="#C9572F"/><path d="M-40-56V48M40-56V48" stroke="#8E3A1E" stroke-width="12"/></svg>`
/** What is left of a plant, beside its stone. */
export const twig = (): string => `<svg class="twig" viewBox="0 -76 60 80" aria-hidden="true"><path d="M6 4Q8-36 34-54" fill="none" stroke="#85592F" stroke-width="4" stroke-linecap="round"/><path fill="#A98236" d="M32-54C46-60 56-34 50-14C40-22 32-38 32-54Z"/></svg>`
export const moon = (): string => `<svg class="moon" viewBox="0 0 100 100" aria-hidden="true"><path fill="#FFF0C9" d="M62 1.5A50 50 0 1 0 98.500 62A43 43 0 0 1 62 1.500Z"/></svg>`
export const cloud = (): string => `<svg class="cloud" viewBox="-102 -78 204 128" aria-hidden="true"><g fill="#fff"><circle cx="-62" cy="8" r="40"/><circle cx="-10" cy="-18" r="58"/><circle cx="56" cy="6" r="44"/><rect x="-100" y="6" width="200" height="42" rx="21"/></g></svg>`

type Box = readonly [number, number, number, number]
/** Stars, in hundredths of the sky, none of them where the words are. */
export function stars(count: number, seed: number, keep: Box, kind: string): string {
  const any = luck(seed); let out = ""
  for (let i = 0; i < count; i++) { const x = any(1, 99), y = any(1, 97), z = any(1, 2.6); if (!(x > keep[0] && x < keep[2] && y > keep[1] && y < keep[3])) out += `<circle cx="${r(x)}%" cy="${r(y)}%" r="${r(z)}"/>` }
  return `<svg class="stars ${kind}" aria-hidden="true">${out}</svg>`
}
/** A line of hills, as wide as it is stretched. */
export const hills = (kind: string, waves: number, up: number, seed: number): string => {
  const any = luck(seed); let d = "M0 60", x = 0
  for (let i = 0; i < waves; i++) { const w = 1000 / waves, h = i % 2 ? any(.4, 1) * up : -any(.5, 1) * up; d += `Q${at(x + w / 2, 60 + h, x + w, 60)}`; x += w }
  return `<svg class="${kind}" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="${d}V200H0Z"/></svg>`
}
/** Where one colour of the page ends and the next begins. */
export const edge = (flip = 1): string => `<svg class="edge" viewBox="0 0 1000 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40Q250 ${40 - 44 * flip} 500 40T1000 40V81H0Z"/></svg>`
/** The pot of the app's own page: a leaf for each part of the round that is done, and at the end a flower. */
export const little = (): string => `<svg class="little" viewBox="-62 -150 124 258" aria-hidden="true"><path class="stem" pathLength="1" d="M0 4C-4-20-6-50 0-104" stroke-width="8"/><g data-leaf="1">${leaf(0, -18, -158, 58, 20, 14)}</g><g data-leaf="2">${leaf(0, -44, -26, 58, 20, -14)}</g><g data-leaf="3">${leaf(0, -72, -150, 50, 17, 14)}</g><g data-leaf="4">${Array.from({ length: 5 }, (_, k) => `<circle class="bloom" cx="${r(Math.cos((k * 72 - 90) * D) * 17)}" cy="${r(-116 + Math.sin((k * 72 - 90) * D) * 17)}" r="12"/>`).join("")}<circle class="fruit" cx="0" cy="-116" r="10"/></g>${pot(TERRACOTTA)}</svg>`
