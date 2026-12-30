// Whoever is on the photo in the mockup: drawn, so that nobody's face is in the repository.
import type { Page } from "playwright-core"
import type { Shape } from "../../src/parts/drawings.ts"

const f = (d: string, fill: string): Shape => ["path", { d, fill }], l = (d: string, stroke: string, width: number): Shape => ["path", { d, fill: "none", stroke, "stroke-width": width }]
const o = (cx: number, cy: number, rx: number, ry: number, fill: string): Shape => ["ellipse", { cx, cy, rx, ry, fill }]
const HAIR = "#5A3522", STRAW = "#EBC67C", LEAF = "#3FA65A", ACT = "#1B6B3A", INK = "#3A1A0C"
/** 300 wide and 400 high. */
export const PERSON: Shape[] = [
  f("M0 0 L300 0 L300 400 L0 400 Z", "#D3E5D9"), l("M50 0 L50 400 M150 0 L150 400 M250 0 L250 400 M0 80 L300 80", "#E6F1EA", 7),
  o(14, 215, 72, 62, "#8CC39A"), o(290, 200, 64, 74, "#7DB88A"), o(46, 285, 66, 58, "#5FA371"), o(268, 290, 62, 66, "#559868"), o(6, 360, 70, 60, "#468757"), o(300, 372, 74, 62, "#468757"),
  f("M106 172 C94 214 97 288 108 306 C112 313 122 312 130 312 L170 312 C178 312 188 313 192 306 C203 288 206 214 194 172 Z", HAIR), f("M62 400 C62 326 100 298 150 298 C200 298 238 326 238 400 Z", "#4F7CAC"), f("M133 250 L167 250 L170 300 C162 316 138 316 130 300 Z", "#D39B77"),
  o(150, 214, 38, 45, "#E8B591"), f("M110 212 C108 180 130 164 150 164 C170 164 192 180 190 212 C178 198 162 191 146 193 C131 195 119 202 110 212 Z", HAIR),
  f("M103 172 C103 126 121 108 150 108 C179 108 197 126 197 172 Z", "#F2D592"), f("M102 156 C118 164 182 164 198 156 L199 173 L101 173 Z", "#C7653F"), o(150, 175, 88, 14, STRAW),
  o(136, 219, 3.6, 4.2, INK), o(164, 219, 3.6, 4.2, INK), o(127, 231, 6, 4, "#F0A08A"), o(173, 231, 6, 4, "#F0A08A"), l("M139 236 C145 245 155 245 161 236", "#9C4632", 3.2),
  l("M150 352 C150 344 150 340 150 334", LEAF, 5), f("M150 338 C137 339 129 331 128 319 C141 318 150 326 150 338 Z", LEAF), f("M150 335 C149 323 157 315 171 315 C172 328 163 336 150 335 Z", ACT), f("M124 350 L176 350 L171 400 L129 400 Z", "#D97A4E"),
]
/** The middle of the face, and how much around it is the picture. */
export const FACE = { x: 150, y: 190, side: 156 }

/** The same as a file, as a phone would have it. */
export async function photo(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const drawn = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 300 400" stroke-linecap="round">${PERSON.map(([tag, is]) => `<${tag} ${Object.entries(is).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("")}</svg>`
  const bytes = await page.evaluate(async (svg) => {
    const i = new Image(), c = Object.assign(document.createElement("canvas"), { width: 1200, height: 1600 })
    i.src = `data:image/svg+xml,${encodeURIComponent(svg)}`; await i.decode(); c.getContext("2d")!.drawImage(i, 0, 0)
    return Array.from(new Uint8Array(await (await new Promise<Blob | null>((r) => { c.toBlob(r, "image/jpeg") }))!.arrayBuffer()))
  }, drawn)
  return { name: "me.jpg", mimeType: "image/jpeg", buffer: Buffer.from(bytes) }
}
