// What moves over Today for each warning, drawn on a canvas: the demo that the owner approved on 2027-01-01, with its numbers.
import { FULL, type Kind } from "../../shared/notices.ts"
import { BODY, list } from "./mascot.ts"

/** One picture: `t` seconds from the beginning, `dt` from the one before, `k` how much of it is there. It is over when it gives back false. */
type Scene = (t: number, dt: number, k: number) => boolean | void
/** One that passes counts by itself how much of it is there. */
type Passing = (t: number, dt: number) => boolean
type Line = [x: number, y: number, toX: number, toY: number, at: number, width: number, deep: number]
interface Wind { y: number; s: number; v: number; l: number; a: number; curl: boolean }
interface Stage {
  g: CanvasRenderingContext2D; W: number; H: number; calm: boolean; dark: boolean; day: boolean
  /** Where the page ends, above the menu of a phone. */
  floor: number
  /** The row of the warning, where it is now. */
  row(): DOMRect | undefined
  /** What is written over a scene that fills the screen. */
  say: HTMLElement | undefined
}

const TAU = Math.PI * 2, BLUE = "#2E7DF0", GREEN = "#3FA65A", GOLD = "#FFC93C", RED = "#B23A22"
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const LEAF = new Path2D("M0 -10C8 -6 8 5 0 10C-8 5 -8 -6 0 -10Z"), HEART = new Path2D("M0 9C-14 -1 -9 -12 -3 -10C-1 -9.4 0 -8 0 -6.6C0 -8 1 -9.4 3 -10C9 -12 14 -1 0 9Z"), STAR = new Path2D("M0 -12C1.6 -3 3 -1.6 12 0C3 1.6 1.6 3 0 12C-1.6 3 -3 1.6 -12 0C-3 -1.6 -1.6 -3 0 -12Z"), PLANTER = new Path2D(BODY)

/** What lights its row. */
export const LIGHT: Record<Kind, string> = { cold: BLUE, chill: BLUE, hail: BLUE, wind: "#3B9AA8", heat: GOLD, leave: GREEN, rain: BLUE, soak: BLUE, snow: BLUE, after: GOLD, blight: "#8A5A34", pick: RED, plant: GREEN, month: GREEN, bugs: GREEN, fresh: GOLD, inside: GOLD, feed: GREEN, cure: GREEN, better: GREEN, back: GOLD, offline: "#7C8C82", unsaved: RED, off: GOLD, copy: RED, version: GOLD }

function sceneOf(kind: Kind, o: Stage): Scene {
  const { g, W, H, calm, dark, day } = o, big = W >= 720 && H >= 500
  /** Around the words the scene steps back, so that nothing passes behind them. */
  function quiet(k: number): void {
    if (k < 1 || !o.say) return
    for (const e of o.say.querySelectorAll<HTMLElement>(".words, .who")) {
      // where it will be once it has risen to its place
      let n: HTMLElement | null = e, x = 0, y = -o.say.scrollTop; while (n && n !== o.say.parentElement) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null }
      const w = e.offsetWidth, h = e.offsetHeight; g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.translate(x + w / 2, y + h / 2); g.scale(w * .5 + 56, h * .5 + 44)
      const soft = g.createRadialGradient(0, 0, 0, 0, 0, 1.25); soft.addColorStop(0, "#000000F2"); soft.addColorStop(.72, "#000000E6"); soft.addColorStop(1, "#0000"); g.fillStyle = soft; g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.fill(); g.restore()
    }
  }
  const under = (k: number, draw: () => void) => { g.save(); g.globalCompositeOperation = "destination-over"; g.globalAlpha = k; draw(); g.restore() }
  function frost(): Line[] {
    const lines: Line[] = [], grow = (x: number, y: number, a: number, long: number, w: number, from: number, deep: number) => {
      const step = 5; let at = from
      for (let d = 0; d < long; d += step) {
        const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step; lines.push([x, y, nx, ny, at, w * (1 - (d / long) * .7), deep]); x = nx; y = ny; at += .011; a += rnd(-.05, .05)
        if (deep < 2 && d > step && (d / step) % 2 < 1) { const left = (long - d) * (deep ? .34 : .46); if (left > 6) { grow(x, y, a + 1.05, left, w * .6, at, deep + 1); grow(x, y, a - 1.05, left, w * .6, at, deep + 1) } }
      }
    }
    const round = 2 * (W + H), gap = Math.max(26, Math.min(W, H) / 15), most = Math.min(190, Math.min(W, H) * .24)
    for (let d = 0; d < round; d += gap * rnd(.7, 1.3)) {
      let x: number, y: number, a: number; if (d < W) [x, y, a] = [d, 0, Math.PI / 2]; else if (d < W + H) [x, y, a] = [W, d - W, Math.PI]; else if (d < 2 * W + H) [x, y, a] = [d - W - H, H, -Math.PI / 2]; else [x, y, a] = [0, d - 2 * W - H, 0]
      const corner = Math.min(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y)), near = Math.max(0, 1 - corner / (Math.min(W, H) * .55))
      if (x === W) a = Math.atan2(H / 2 - y, -W / 2) * near * .6 + (y < H / 2 ? Math.PI : -Math.PI) * (1 - near * .6); else a = a * (1 - near * .5) + Math.atan2(H / 2 - y, W / 2 - x) * near * .5
      grow(x, y, a + rnd(-.35, .35), (most * .3 + most * .9 * near) * rnd(.5, 1.05), 1.7, rnd(0, .25), 0)
    }
    return lines.sort((a, b) => a[4] - b[4])
  }
  function Cold(): Scene {
    const lines = frost(), ice = document.createElement("canvas"), r = g.canvas.width / W; ice.width = g.canvas.width; ice.height = g.canvas.height; const i = ice.getContext("2d")!; i.scale(r, r); i.lineCap = "round"
    const last = lines.at(-1)![4], flakes = list(Math.max(46, Math.min(150, (W * H) / 7000)) | 0, () => { const z = Math.random() ** 1.6; return { x: rnd(0, W), y: rnd(-H, H), z, r: .9 + z * 2.6, v: 26 + z * 58, s: rnd(0, 7), star: z > .72, turn: rnd(0, 6) } })
    let done = 0
    const upTo = (t: number) => { while (done < lines.length && lines[done]![4] <= t) { const [a, b, c, d, , w, deep] = lines[done++]!; i.strokeStyle = `rgba(226, 242, 255, ${[.95, .7, .45][deep]!})`; i.lineWidth = w; i.beginPath(); i.moveTo(a, b); i.lineTo(c, d); i.stroke() } }
    return (t, dt, k) => {
      upTo(calm ? last : Math.min(1, t / 1.9) ** .8 * last)
      g.globalAlpha = k; g.save(); const s = 1 + (1 - k) * .12; g.translate(W / 2, H / 2); g.scale(s, s); g.translate(-W / 2, -H / 2); g.drawImage(ice, 0, 0, W, H); g.restore()
      for (const f of flakes) {
        if (!calm) { f.y += f.v * dt; f.x += Math.sin(t * .9 + f.s) * (6 + f.z * 14) * dt; f.turn += dt * .6; if (f.y > H + 12) { f.y = -12; f.x = rnd(0, W) } }
        g.globalAlpha = (.35 + f.z * .6) * k; if (!f.star) { g.fillStyle = "#fff"; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill(); continue }
        g.strokeStyle = "#fff"; g.lineWidth = 1.3; g.lineCap = "round"; g.save(); g.translate(f.x, f.y); g.rotate(f.turn); g.beginPath(); for (let n = 0; n < 6; n++) { g.rotate(Math.PI / 3); const q = f.r * 2.3; g.moveTo(0, 0); g.lineTo(0, -q); g.moveTo(-q * .3, -q * .85); g.lineTo(0, -q * .58); g.lineTo(q * .3, -q * .85) } g.stroke(); g.restore()
      }
      if (day) pale(k); quiet(k); under(Math.min(1, t / 1.4) * k, () => { g.translate(W / 2, H / 2); g.scale(W / 2, H / 2); const edge = g.createRadialGradient(0, 0, .55, 0, 0, 1.42); edge.addColorStop(0, "#BFE0FF00"); edge.addColorStop(.5, "#CDE7FF38"); edge.addColorStop(1, "#DDF0FF90"); g.fillStyle = edge; g.fillRect(-1, -1, 2, 2) })
    }
  }
  const leafAt = (x: number, y: number, s: number, a: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = c; g.fill(LEAF); g.restore() }
  /** The low sun of a cold day: there, and not warm. */
  function pale(k: number): void { const x = W * (W > H ? .9 : .84), y = W > H ? H * .17 : H * .1, R = Math.min(W, H) * .065; g.globalAlpha = k; g.fillStyle = "#FFF8E2"; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); under(k, () => { const glow = g.createRadialGradient(x, y, R * .6, x, y, R * 5); glow.addColorStop(0, "#FFF8E270"); glow.addColorStop(1, "#FFF8E200"); g.fillStyle = glow; g.fillRect(0, 0, W, H) }) }
  /** One line of wind, which comes and goes. */
  function blow(w: Wind, t: number, k: number, a: number): void {
    const at = calm ? w.s : (w.s + t * w.v) % 1.3, x0 = (at * 1.5 - .6) * W, long = w.l * W; g.globalAlpha = a * Math.sin(Math.min(1, at / 1.3) * Math.PI) * k; g.strokeStyle = "#DCE4FF"; g.lineWidth = 2; g.beginPath()
    for (let d = 0; d <= long; d += 8) { const x = x0 + d, y = w.y + Math.sin(d * .012 + w.s * 9) * w.a; d ? g.lineTo(x, y) : g.moveTo(x, y) }
    if (w.curl) { const x = x0 + long, y = w.y + Math.sin(long * .012 + w.s * 9) * w.a; g.bezierCurveTo(x + 30, y - 4, x + 34, y - 34, x + 12, y - 32); g.bezierCurveTo(x - 2, y - 30, x + 2, y - 14, x + 12, y - 18) } g.stroke()
  }
  /** Cold, but it does not freeze: a clear night with wind. */
  function Chill(): Scene {
    const R = Math.min(W, H) * .1, mx = W > H ? W * .88 : W * .8, my = W > H ? H * .2 : H * .11, moon = new Path2D("M20 -98A100 100 0 1 0 98 20A78 78 0 0 1 20 -98Z")
    const grey = list(6, (i) => ({ x: rnd(-.1, 1.1) * W, y: H * [.05, .13, .24, .74, .85, .94][i]!, s: rnd(.9, 1.7) * (big ? 1.5 : 1), v: rnd(24, 50) })), stars = list(Math.min(120, (W * H) / 5200) | 0, () => ({ x: rnd(0, W), y: rnd(0, H) ** 1.02, r: rnd(.6, 1.7), s: rnd(0, 7), v: rnd(1, 3) })), winds = list(W > H ? 7 : 9, (i): Wind => ({ y: H * (.06 + .9 * (i / (W > H ? 6 : 8))) + rnd(-14, 14), s: rnd(0, 1), v: rnd(.22, .4), l: rnd(.3, .6), a: rnd(8, 20), curl: i % 3 === 1 })), bits = list(9, () => ({ x: rnd(-W, W), y: rnd(0, H), v: rnd(150, 300), s: rnd(.5, .95), r: rnd(0, 6), c: ["#8FBF7A", "#C9A25B", "#A9D69A"][rnd(0, 3) | 0]! }))
    return (t, dt, k) => {
      if (!day) for (const s of stars) { g.globalAlpha = k * (calm ? .8 : .45 + .5 * Math.sin(t * s.v + s.s) ** 2) * Math.min(1, t * 1.5); g.fillStyle = "#fff"; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill() }
      g.globalAlpha = k; g.lineCap = "round"
      for (const w of winds) blow(w, t, k, .5)
      for (const b of bits) { if (!calm) { b.x += b.v * dt; b.y += Math.sin(t * 3 + b.r) * 40 * dt; b.r += dt * 3; if (b.x > W + 20) { b.x = -20; b.y = rnd(0, H) } } g.globalAlpha = .9 * k; leafAt(b.x, b.y, b.s, b.r, b.c) }
      if (day) { for (const c of grey) { if (!calm && (c.x += c.v * dt) > W + 90 * c.s) c.x = -90 * c.s; g.fillStyle = "#fff"; cloud(c.x, c.y, c.s, .16 * k) } pale(k); return quiet(k) }
      quiet(k); g.globalAlpha = k; g.save(); g.translate(mx, my + (calm ? 0 : (1 - Math.min(1, t / .9)) ** 2 * 60)); g.rotate(-.1); g.scale(R / 100, R / 100); g.fillStyle = "#FFF1C4"; g.fill(moon); g.restore()
      under(k, () => { const glow = g.createRadialGradient(mx, my, R * .4, mx, my, R * 5); glow.addColorStop(0, "#FFF1C455"); glow.addColorStop(1, "#FFF1C400"); g.fillStyle = glow; g.fillRect(0, 0, W, H) })
    }
  }
  function Heat(): Scene {
    const R = Math.min(W, H) * .2, x = W * (W > H ? .86 : .5), y = -R * .15, motes = list(Math.min(70, (W * H) / 11000) | 0, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(14, 46), r: rnd(.8, 2.4), s: rnd(0, 7) }))
    return (t, dt, k) => {
      const rise = calm ? 1 : 1 - (1 - Math.min(1, t / 1.1)) ** 3, cy = y - (1 - rise) * R * 2, far = Math.hypot(W, H)
      g.save(); g.globalAlpha = k; g.translate(x, cy); g.rotate(calm ? .1 : t * .09); for (let n = 0; n < 16; n++) { g.rotate(Math.PI / 8); const l = R * (n % 2 ? 2.5 : 3.3) * rise * (calm ? 1 : 1 + .06 * Math.sin(t * 2 + n)), ray = g.createLinearGradient(0, R, 0, l); ray.addColorStop(0, "#FFE9AEB0"); ray.addColorStop(1, "#FFE9AE00"); g.fillStyle = ray; g.beginPath(); g.moveTo(-R * .1, R * 1.06); g.lineTo(R * .1, R * 1.06); g.lineTo(R * .26, l); g.lineTo(-R * .26, l); g.fill() } g.restore()
      g.globalAlpha = k; g.fillStyle = "#FFE08A"; g.beginPath(); g.arc(x, cy, R, 0, 7); g.fill(); g.fillStyle = "#FFF1C4"; g.beginPath(); g.arc(x, cy, R * .82, 0, 7); g.fill()
      for (let n = 0; n < 6; n++) { const base = H - ((calm ? n * .17 : (t * .07 + n / 6) % 1) * H * .62), a = Math.sin((1 - (H - base) / (H * .62)) * Math.PI) * .16; if (a <= 0) continue; g.globalAlpha = a * k; g.strokeStyle = "#FFD79A"; g.lineWidth = 10; g.beginPath(); for (let px = -10; px <= W + 10; px += 8) { const py = base + Math.sin(px * .022 + t * 2.1 + n * 1.7) * 7 + Math.sin(px * .009 - t) * 6; px < 0 ? g.moveTo(px, py) : g.lineTo(px, py) } g.stroke() }
      g.fillStyle = "#FFE3B0"; for (const m of motes) { if (!calm) { m.y -= m.v * dt; m.x += Math.sin(t + m.s) * 10 * dt; if (m.y < -6) { m.y = H + 6; m.x = rnd(0, W) } } g.globalAlpha = .55 * k * Math.min(1, m.y / (H * .4)); g.beginPath(); g.arc(m.x, m.y, m.r, 0, 7); g.fill() }
      quiet(k); under(k, () => { const glow = g.createRadialGradient(x, cy, R * .6, x, cy, far * .5); glow.addColorStop(0, "#FFE39AE6"); glow.addColorStop(.25, "#FFC45C66"); glow.addColorStop(.6, "#FFB03B14"); glow.addColorStop(1, "#FFB03B00"); g.fillStyle = glow; g.fillRect(0, 0, W, H) })
    }
  }
  /** The mascot under an umbrella, and the ice that jumps off it. */
  function Hail(): Scene {
    const s = big ? 1.5 : 1, z = s * (H < 500 ? .55 : 1), puffs = [1, 0].map((back) => list(Math.ceil(W / (46 * z)) + 2, (i) => ({ x: (i - .5 + back * .5) * 46 * z, y: (rnd(-16, 4) + back * 18) * z, r: rnd(30, 44) * z, q: rnd(0, 7) }))), fresh = () => ({ x: rnd(0, W * 1.05), vx: rnd(-40, 10), vy: rnd(560, 900), hits: 0 }), balls = list(Math.min(130, 36 + (W * H) / 9000) | 0, () => ({ ...fresh(), y: calm ? rnd(0, H) : rnd(-H * 1.3, 0), r: rnd(2.8, 5.8) * (big ? 1.25 : 1) }))
    let dome: readonly [x: number, y: number, rx: number, ry: number] | undefined, bolt: [number, number][] = [], next = 1.4, lit = -9
    return (t, dt, k) => {
      if (!dome && t > 1.1) { const p = o.say?.querySelector(".pot")?.getBoundingClientRect(); if (p) { const u = p.width / 312; dome = [p.left + 156 * u, p.top + 22 * u, 182 * u, 84 * u] } }
      puffs.forEach((clouds, front) => { g.globalAlpha = k; g.fillStyle = (day ? ["#5E6D80", "#77879B"] : ["#39465A", "#4B596E"])[front]!; g.beginPath(); for (const c of clouds) { const x = c.x + Math.sin(t * .5 + c.q) * 5; g.moveTo(x + c.r, c.y); g.arc(x, c.y, c.r, 0, 7) } g.fill() })
      if (!calm && t > next) { lit = t; next = t + 3.8; let x = W * (Math.random() < .5 ? rnd(.08, .24) : rnd(.76, .92)), y = 20 * s; bolt = [[x, y]]; while (y < H * .3) { x += rnd(-22, 22) * s; y += rnd(16, 34) * s; bolt.push([x, y]) } }
      if (t - lit < .4) { g.globalAlpha = (1 - (t - lit) / .4) * k; g.strokeStyle = "#FFE9A3"; g.lineWidth = 3.5 * s; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath(); bolt.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() }
      for (const b of balls) {
        if (!calm) {
          const was = b.y; b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt
          if (dome && b.vy > 0) { const q = (b.x - dome[0]) / dome[2]; if (Math.abs(q) < 1) { const top = dome[1] - dome[3] * Math.sqrt(1 - q * q) - b.r; if (was <= top + 6 && b.y >= top) { b.y = top; b.vy = -rnd(140, 330); b.vx = q * rnd(120, 280) } } }
          if (b.y > H - b.r) { if (b.hits++ < 2) { b.y = H - b.r; b.vy *= -.32; b.vx = rnd(-60, 60) } else Object.assign(b, fresh(), { y: rnd(-H * .3, -10) }) }
        }
        g.globalAlpha = .28 * k; if (b.vy > 300) { g.strokeStyle = "#DCE9FA"; g.lineWidth = b.r; g.lineCap = "round"; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .02, b.y - 20); g.stroke() }
        g.globalAlpha = k; g.fillStyle = "#B7CBE4"; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.fillStyle = "#F4F9FF"; g.beginPath(); g.arc(b.x - b.r * .18, b.y - b.r * .2, b.r * .76, 0, 7); g.fill()
      }
      quiet(k)
    }
  }
  /** Everything flies to one side, and an empty pot rolls away. */
  function Gale(): Scene {
    const n = W > H ? 11 : 15, s = big ? 1.5 : 1, winds = list(n, (i): Wind => ({ y: H * (.03 + .94 * (i / (n - 1))) + rnd(-10, 10), s: rnd(0, 1), v: rnd(.75, 1.25), l: rnd(.3, .65), a: rnd(6, 15), curl: i % 3 === 1 })), C = ["#8FBF7A", "#D9A84E", "#B9DDA6", "#C9743B"], bits = list(big ? 34 : 22, (i) => ({ x: rnd(-W * .5, W), y: rnd(0, H), v: rnd(480, 900), s: rnd(.6, 1.2) * s, r: rnd(0, 6), c: C[i % 4]! })), clouds = list(5, (i) => ({ x: rnd(-.2, 1) * W, y: H * [.04, .1, .18, .88, .96][i]!, s: rnd(1, 1.8) * s, v: rnd(90, 170) }))
    return (t, dt, k) => {
      g.fillStyle = "#fff"; for (const c of clouds) { if (!calm && (c.x += c.v * dt) > W + 90 * c.s) c.x = -90 * c.s; cloud(c.x, c.y, c.s, .13 * k) }
      g.lineCap = "round"; for (const w of winds) blow(w, t, k, .62)
      for (const b of bits) { if (!calm) { b.x += b.v * dt; b.y += Math.sin(t * 5 + b.r) * 70 * dt; b.r += dt * 8; if (b.x > W + 20) { b.x = -20; b.y = rnd(0, H) } } g.globalAlpha = .95 * k; leafAt(b.x, b.y, b.s, b.r, b.c) }
      const q = calm ? .84 : ((t - .9) % 4) / 2.3, R = 27 * s; if (q > 0 && q < 1) { g.globalAlpha = k; g.save(); g.translate(-50 + (W + 100) * q, H - R - Math.abs(Math.sin(q * 10)) * 16 * s); g.rotate((q * W) / (R * 1.5)); g.scale(.19 * s, .19 * s); g.translate(-256, -356); g.fillStyle = "#F5A378"; g.fill(PLANTER); g.restore() }
      quiet(k)
    }
  }
  const cloud = (x: number, y: number, s: number, a: number) => { g.globalAlpha = a; g.beginPath(); for (const [cx, cy, r] of [[-34, 6, 20], [-10, -8, 27], [20, -2, 23], [42, 8, 17]] as const) { g.moveTo(x + cx * s + r * s, y + cy * s); g.arc(x + cx * s, y + cy * s, r * s, 0, 7) } g.rect(x - 36 * s, y + 4 * s, 80 * s, 21 * s); g.fill() }
  /** The day before a holiday: someone goes, and somebody stays at home and waves. */
  function Leave(): Scene {
    const clouds = list(W > H ? 7 : 6, (i) => ({ x: rnd(-.1, 1.1) * W, y: H * [.07, .16, .3, .72, .84, .93, .1][i]!, s: rnd(.7, 1.5) * (big ? 1.5 : 1), v: rnd(6, 16), a: rnd(.1, .2) })), plane = new Path2D("M0 0L-46 -5C-52 -5 -60 -20 -66 -20H-72L-66 -2C-76 -2 -82 -9 -86 -9H-90L-86 3C-86 7 -80 9 -74 9H-44L-58 30H-50L-22 9H-4C6 9 8 2 0 0Z")
    const way = (p: number): [number, number] => [W * (-.12 + 1.24 * p), H * (W > H ? .2 : .15) - Math.sin(p * Math.PI * .9) * H * .09]
    return (t, dt, k) => {
      g.fillStyle = "#fff"; for (const c of clouds) { if (!calm) { c.x += c.v * dt; if (c.x > W + 90 * c.s) c.x = -90 * c.s } cloud(c.x, c.y, c.s, c.a * k * Math.min(1, t * 1.4)) }
      const p = calm ? .72 : Math.max(0, (t - .5) % 7.5) / 5.2, [x, y] = way(Math.min(p, 1.05)), [bx, by] = way(Math.min(p, 1.05) - .01), s = big ? .8 : .55
      g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.lineCap = "round"; g.setLineDash([2, 10]); g.beginPath(); const from = Math.max(0, p - .55); for (let q = from; q < Math.min(p, 1.05) - .05; q += .01) { const [a, b] = way(q); q === from ? g.moveTo(a, b) : g.lineTo(a, b) } g.globalAlpha = .75 * k * Math.max(0, Math.min(1, (1.45 - p) * 3)); g.stroke(); g.setLineDash([])
      if (p < 1.05) { g.globalAlpha = k; g.save(); g.translate(x, y); g.rotate(Math.atan2(y - by, x - bx)); g.scale(s, s); g.fillStyle = "#fff"; g.fill(plane); g.restore() }
      quiet(k)
    }
  }

  // the ones that pass: over the page, which stays as it is and can be touched
  const floor = o.floor, tall = big ? 192 : 128, half = big ? 84 : 56
  /** It is over when it returns false. `k`: how much of it is there. */
  const passes = (long: number, draw: (t: number, dt: number, k: number) => void): Passing => (t, dt) => { if (t > long) return false; draw(t, dt, Math.min(1, t / .3) * Math.max(0, Math.min(1, (long - .1 - t) / .6))); g.globalAlpha = 1; return true }
  function Rain(): Passing {
    const drops = list(Math.min(190, (W * H) / 3600) | 0, () => ({ x: rnd(-60, W), y: rnd(-H * 1.1, 0), v: rnd(760, 1180), l: rnd(14, 34), z: rnd(.35, 1) })), bits: { x: number; y: number; vx: number; vy: number; life: number }[] = [], colour = dark ? "#6BA6FF" : BLUE
    const splash = (x: number, y: number, side: number) => { for (let n = 0; n < 3; n++) bits.push({ x, y, vx: rnd(-side, side), vy: rnd(-150, -50), life: .42 }) }
    return passes(3.4, (t, dt, k) => {
      const sky = g.createLinearGradient(0, 0, 0, H * .7); sky.addColorStop(0, "#5B8FD04D"); sky.addColorStop(1, "#5B8FD000"); g.globalAlpha = k; g.fillStyle = sky; g.fillRect(0, 0, W, H); g.lineCap = "round"; g.strokeStyle = colour
      const row = o.row(), top = (row?.top ?? -99) + 4, leaf = floor - tall * .88
      for (const d of drops) {
        const before = d.y, over = (y: number) => before < y && d.y >= y; d.y += d.v * dt; d.x += d.v * .1 * dt
        if (row && over(top) && d.x > row.left && d.x < row.right && Math.random() < .55) { splash(d.x, top, 70); d.y = H + 99 } else if (t > .8 && t < 2.6 && over(leaf) && Math.abs(d.x - W / 2) < half) { splash(d.x, leaf, 90); d.y = H + 99 }
        if (d.y > H + 40 && t < 2.3) { d.y = rnd(-90, -20); d.x = rnd(-60, W) }
        g.globalAlpha = .5 * d.z * k; g.lineWidth = 1 + d.z * 1.1; g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - d.l * .1, d.y - d.l); g.stroke()
      }
      g.fillStyle = colour; for (const s of bits) { s.life -= dt; if (s.life <= 0) continue; s.vy += 420 * dt; s.x += s.vx * dt; s.y += s.vy * dt; g.globalAlpha = Math.min(1, s.life * 3) * .8 * k; g.beginPath(); g.arc(s.x, s.y, 1.7, 0, 7); g.fill() }
    })
  }
  const soft = (q: number) => { q = Math.min(1, Math.max(0, q)); return q * q * (3 - 2 * q) }, onFloor = (draw: () => void) => { g.save(); g.beginPath(); g.rect(0, 0, W, floor); g.clip(); draw(); g.restore() }
  /** It rains so much that the pot floats, then the water goes. */
  function Soak(): Passing {
    const rain = Rain(); return passes(3.4, (t, dt) => { rain(t, dt); const up = soft((t - .5) / .9) * (1 - soft((t - 2.5) / .7)), y = floor - tall * .36 * up + 2; onFloor(() => { for (const [a, v, q, c] of [[.42, 2.6, 0, "#7FB2F5"], [.5, 3.4, 2, "#4F8FEA"]] as const) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, y + (q ? 7 : 0) + Math.sin(x * .03 + t * v + q) * 4 * up); g.lineTo(W, H); g.fill() } }) })
  }
  /** White flakes that sway down slowly, and lie where they land. */
  function Snow(): Passing {
    const s = big ? 1.4 : 1, all = list(Math.min(120, 26 + (W * H) / 9000) | 0, (i) => { const z = Math.random(); return { x: rnd(-20, W + 20), y: rnd(-H * .35, H), z, star: i % 5 < 2, v: (46 + z * 60) * s, q: rnd(0, 7), r: rnd(0, 6), w: rnd(.7, 1.3), turn: rnd(-.9, .9) } }), hills = list(Math.ceil(W / 46) + 2, (i) => ({ x: (i - .5) * 46, r: rnd(.75, 1.15) }))
    const crystal = (q: number) => { g.beginPath(); for (let n = 0; n < 6; n++) { g.rotate(Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -q); g.moveTo(-q * .3, -q * .88); g.lineTo(0, -q * .58); g.lineTo(q * .3, -q * .88) } g.stroke() }
    return passes(3.8, (t, dt, k) => {
      g.fillStyle = g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineJoin = "round"
      for (const f of all) { f.y += f.v * dt; if (f.y > H + 16) { f.y = -16; f.x = rnd(0, W) } const x = f.x + Math.sin(t * 1.5 * f.w + f.q) * (14 + f.z * 20), a = f.r + t * f.turn; g.globalAlpha = (.7 + f.z * .3) * k; if (!f.star) { g.beginPath(); g.arc(x, f.y, (2 + f.z * 2.6) * s, 0, 7); g.fill(); continue } g.lineWidth = (1.5 + f.z * .6) * s; g.save(); g.translate(x, f.y); g.rotate(a); crystal((6.5 + f.z * 6) * s); g.restore() }
      const up = soft((t - .2) / 2.3) * (1 - soft((t - 3.15) / .5)), h = tall * .1 * up; if (h > .5) onFloor(() => { for (const [c, more] of [["#9DBFE4", 3], ["#FFFFFF", 0]] as const) { g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); for (const m of hills) { g.moveTo(m.x + 40, floor); g.ellipse(m.x, floor + 4, 40, h * m.r * (1 + 1.3 * soft((Math.abs(m.x - W / 2) - half) / (half * 1.6))) + more, 0, 0, 7) } g.fill() } })
    })
  }
  /** What the wind left on the ground, and the sun that comes out again. */
  function After(): Passing {
    const C = ["#8FBF5A", "#3FA65A", "#C9A25B"], all = list(big ? 24 : 13, (i) => ({ x: rnd(.02, .98) * W, at: rnd(0, .7), end: floor - rnd(4, 12), v: rnd(.8, 1.2) * Math.max(H, 640), r: rnd(0, 6), s: rnd(.8, 1.3) * (big ? 1.4 : 1), twig: i % 4 === 0, c: C[i % 3]! }))
    return passes(3.4, (t, _, k) => onFloor(() => {
      const up = soft((t - 1.3) / .7), R = tall * .58, x = W / 2, y = floor - tall * .42 * up + (1 - up) * R * 1.6; if (up) { g.save(); g.translate(x, y); g.rotate(t * .25); g.globalAlpha = .9 * k; g.fillStyle = "#FFD364"; for (let n = 0; n < 12; n++) { g.rotate(Math.PI / 6); g.beginPath(); g.roundRect(-4, R * 1.16, 8, R * .3, 4); g.fill() } g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.restore() }
      for (const l of all) { const fall = -20 + (t - l.at) * l.v, y = Math.min(l.end, fall), a = l.r + Math.min(t - l.at, (l.end + 20) / l.v) * 4; g.globalAlpha = k; if (!l.twig) { leafAt(l.x, y, l.s, a, l.c); continue } g.save(); g.translate(l.x, y); g.rotate(a * .4); g.strokeStyle = "#8A5A34"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(-16, 0); g.lineTo(16, 0); g.moveTo(2, 0); g.lineTo(10, -9); g.stroke(); g.restore() }
    }))
  }
  /** Warm and wet for two days: mist, and what travels in it. */
  function Blight(): Passing {
    const s = big ? 1.5 : 1, mist = list(big ? 9 : 5, (i) => ({ x: ((i + .5) / (big ? 9 : 5)) * W, y: rnd(.1, .8), s: rnd(1.3, 2.1) * s, v: rnd(14, 34) * (i % 2 ? 1 : -1) })), dust = list(34, () => ({ x: rnd(-1, 1), y: rnd(0, 1), r: rnd(1.6, 3.6) * s, q: rnd(0, 7), at: rnd(.5, 1.6) }))
    return passes(3.4, (t, dt, k) => onFloor(() => { g.fillStyle = dark ? "#55665B" : "#B4C4BA"; for (const m of mist) { m.x += m.v * dt; cloud(m.x, floor - m.y * tall * .8, m.s, .5 * k) } g.fillStyle = dark ? "#C08A5C" : "#8A5A34"; for (const d of dust) { const q = t - d.at; if (q < 0) continue; g.globalAlpha = .85 * k * Math.min(1, q * 3); g.beginPath(); g.arc(W / 2 + d.x * half * (3.2 - Math.min(2, q)) + Math.sin(q * 2 + d.q) * 12, floor - tall * (.35 + d.y * .95) + Math.cos(q * 1.6 + d.q) * 9, d.r, 0, 7); g.fill() } }))
  }
  /** The house it will soon go into, while the leaves fall. */
  function Inside(): Passing {
    const fall = Leaves(); return passes(3.5, (t, dt) => { fall(t, dt); const up = soft((t - .1) / .5) * (1 - soft((t - 3) / .4)), w = half * 1.75, h = tall * 1.18, y = floor + (1 - up) * h * 1.7; g.globalAlpha = 1; onFloor(() => { g.lineJoin = "round"; g.fillStyle = "#9C4A30"; g.fillRect(W / 2 + w * .42, y - h * 1.5, w * .28, h * .5); g.fillStyle = "#F0DAB2"; g.fillRect(W / 2 - w, y - h, w * 2, h + 2); g.fillStyle = "#B4583A"; g.beginPath(); g.moveTo(W / 2 - w * 1.2, y - h * .96); g.lineTo(W / 2, y - h * 1.56); g.lineTo(W / 2 + w * 1.2, y - h * .96); g.closePath(); g.fill(); g.fillStyle = "#FFF3CF"; g.beginPath(); g.roundRect(W / 2 - half * 1.22, y - tall * 1.08, half * 2.44, tall * 1.2, [half * .9, half * .9, 0, 0]); g.fill() }) })
  }
  const tomato = (x: number, y: number, r: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = "#E5482D"; g.beginPath(); g.ellipse(0, 0, r, r * .9, 0, 0, 7); g.fill(); g.fillStyle = "#FFFFFF55"; g.beginPath(); g.ellipse(-r * .4, -r * .25, r * .2, r * .12, -.6, 0, 7); g.fill(); g.fillStyle = "#2F8A47"; for (let n = 0; n < 5; n++) { g.save(); g.translate(0, -r * .72); g.rotate((n / 5) * TAU); g.scale(r / 46, r / 30); g.translate(0, -8); g.fill(LEAF); g.restore() } g.restore() }
  /** Things thrown up from behind the pot, which fall back. */
  const thrown = <T extends object>(n: number, from: number, to: number, make: (i: number) => T) => list(n, (i) => ({ at: from + (to - from) * (i / n), vx: rnd(-1, 1) * (big ? 300 : 190), vy: -rnd(.75, 1.1) * (big ? 760 : 620), r: rnd(0, 6), vr: rnd(-5, 5), ...make(i) }))
  const throwAll = <T extends { at: number; vx: number; vy: number; r: number; vr: number }>(things: T[], draw: (o: T, x: number, y: number, a: number) => void) => passes(3.3, (t, _, k) => { const y0 = floor - tall * .55; for (const o of things) { const q = t - o.at; if (q < 0) continue; const x = W / 2 + o.vx * q, y = y0 + o.vy * q + 620 * q * q; if (y > floor + 20) continue; g.globalAlpha = k; g.save(); g.beginPath(); g.rect(0, 0, W, floor); g.clip(); draw(o, x, y, o.r + o.vr * q); g.restore() } })
  function Jump(): Passing { return throwAll(thrown(11, .7, 2, () => ({ s: rnd(13, 20) * (big ? 1.4 : 1) })), (o, x, y, a) => tomato(x, y, o.s, a * .3)) }
  function Confetti(): Passing { const C = ["#FF7A9C", GOLD, "#6FCB8F", "#6BA6FF"]; return throwAll(thrown(64, .7, 1.5, (i) => ({ c: C[i % 4]!, vx: rnd(-1, 1) * (big ? 460 : 260), vy: -rnd(.6, 1.35) * (big ? 820 : 680) })), (o, x, y, a) => { g.fillStyle = o.c; g.translate(x, y); g.rotate(a); g.scale(1, Math.cos(a * 2)); g.fillRect(-4, -7, 8, 14) }) }
  /** Seedlings that come up in a row along the bottom. */
  function Sprouts(): Passing {
    const gap = big ? 64 : 40, n = Math.ceil(W / gap), all = list(n, (i) => ({ x: (i + .5) * (W / n), d: Math.abs(i + .5 - n / 2) / (n / 2), s: rnd(.85, 1.2) * (big ? 1.5 : 1) })).filter((s) => Math.abs(s.x - W / 2) > half * 1.15)
    return passes(3.4, (t) => { for (const s of all) { const q = Math.min(1, Math.max(0, (t - .5 - s.d * .9) / .5)), up = q ? 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2 : 0, out = Math.min(1, Math.max(0, (3.1 - t) / .4)), z = Math.max(0, up) * out * s.s; if (!z) continue; g.globalAlpha = 1; g.save(); g.translate(s.x, floor); g.scale(z, z); g.rotate(Math.sin(t * 3 + s.x) * .06); g.strokeStyle = GREEN; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -20); g.stroke(); leafAt(-8, -25, .95, -.95, "#6FCB8F"); leafAt(8, -27, .95, .95, GREEN); g.restore() } })
  }
  function Leaves(): Passing {
    const C = ["#E39B2E", "#C9632B", "#8FBF5A", "#3FA65A"], all = list(Math.min(46, W / 14) | 0, (i) => ({ x: rnd(0, W), y: rnd(-H * .9, -20), v: rnd(.35, .6) * Math.max(H, 600), s: rnd(.7, 1.3) * (big ? 1.4 : 1), r: rnd(0, 6), q: rnd(0, 7), c: C[i % 4]! }))
    return passes(3.4, (t, dt, k) => { for (const l of all) { l.y += l.v * dt; l.x += Math.sin(t * 2.4 + l.q) * 50 * dt; l.r += Math.sin(t * 2 + l.q) * 2.4 * dt; g.globalAlpha = .95 * k; leafAt(l.x, l.y, l.s, l.r, l.c) } })
  }
  /** They walk in, feel looked at, and run. */
  function Bugs(): Passing {
    const all = list(big ? 9 : 6, (i) => ({ side: i % 2 ? 1 : -1, d: rnd(0, .5), y: floor - rnd(10, tall * .8), s: rnd(.8, 1.2) * (big ? 1.5 : 1.05), q: rnd(0, 7), stop: rnd(.12, .34) }))
    return passes(3.4, (t, _, k) => { for (const b of all) {
      const come = Math.min(1, Math.max(0, (t - b.d) / 1.3)), run = Math.max(0, t - 2 - b.d * .3), at = (come * b.stop) * W - run * run * W * .9, x = b.side < 0 ? at : W - at, back = run > 0, go = come < 1 || back, step = t * (back ? 34 : 16) + b.q; if (at < -30) continue
      g.globalAlpha = k; g.save(); g.translate(x, b.y + Math.sin(step) * (go ? 1 : 0)); g.scale((b.side < 0 ? 1 : -1) * (back ? -1 : 1) * b.s, b.s); g.strokeStyle = dark ? "#B9D98A" : "#4F7A2C"; g.lineWidth = 2; g.lineCap = "round"; g.beginPath()
      for (let n = 0; n < 3; n++) { const w = go ? Math.sin(step + n * 2) * 4 : 0; g.moveTo(-5 + n * 5, 3); g.lineTo(-7 + n * 6 + w, 12) } g.moveTo(10, -3); g.quadraticCurveTo(16, -10, 20, -8); g.moveTo(10, -1); g.quadraticCurveTo(17, -6, 21, -3); g.stroke()
      g.fillStyle = "#9CCB5A"; g.beginPath(); g.ellipse(-2, 0, 12, 8, -.08, 0, 7); g.fill(); g.beginPath(); g.arc(10, -1, 5, 0, 7); g.fill(); g.fillStyle = "#1E2F14"; g.beginPath(); g.arc(12, -2, 1.5, 0, 7); g.fill(); g.restore() } })
  }
  function Grains(): Passing {
    const all = list(44, () => ({ at: rnd(.75, 2.3), dx: rnd(-.5, .5), r: rnd(3, 5.5) * (big ? 1.4 : 1), c: ["#C98A4B", "#3FA65A", "#E3B04B"][rnd(0, 3) | 0]! }))
    return passes(3.3, (t, _, k) => { const end = floor - tall * .5, top = end - (big ? 320 : 210); for (const o of all) { const q = (t - o.at) / .55; if (q < 0 || q > 1) continue; g.globalAlpha = k * Math.min(1, q * 5); g.fillStyle = o.c; g.beginPath(); g.arc(W / 2 + o.dx * half * (1.5 - q * .7), top + (end - top) * q * q, o.r, 0, 7); g.fill() } })
  }
  /** What rises from it: crosses, hearts, the z of who sleeps. */
  const rising = (n: number, draw: (q: number) => void, wide = 1): Passing => { const all = list(n, (i) => ({ at: .7 + (i / n) * 1.7, x: rnd(-1, 1) * wide, q: rnd(0, 7), s: rnd(.8, 1.3) * (big ? 1.5 : 1) })); return passes(3.4, (t, _, k) => { for (const o of all) { const q = (t - o.at) / 1.5; if (q < 0 || q > 1) continue; g.globalAlpha = k * Math.sin(q * Math.PI) ** .7; g.save(); g.translate(W / 2 + o.x * half * 1.5 + Math.sin(q * 5 + o.q) * 10, floor - tall * .8 - q * (big ? 190 : 130)); g.scale(o.s, o.s); draw(q); g.restore() } }) }
  function Plus(): Passing { return rising(13, () => { g.fillStyle = GREEN; g.beginPath(); g.roundRect(-9, -3, 18, 6, 2); g.roundRect(-3, -9, 6, 18, 2); g.fill() }) }
  function Hearts(): Passing { return rising(13, () => { g.fillStyle = "#FF7A9C"; g.scale(1.15, 1.15); g.fill(HEART) }) }
  function Zzz(): Passing { return rising(6, (q) => { g.fillStyle = dark ? "#A2AFA6" : "#56645A"; g.font = `600 ${16 + q * 16}px App`; g.rotate(-.2); g.fillText("z", 0, 0) }, .25) }
  function Sparks(): Passing { const all = list(30, () => ({ at: rnd(.6, 2.4), x: W / 2 + rnd(-1, 1) * half * 2.6, y: floor - rnd(.1, 1.7) * tall, s: rnd(.7, 1.7) * (big ? 1.4 : 1) })); return passes(3.3, (t, _, k) => { for (const o of all) { const q = (t - o.at) / .7; if (q < 0 || q > 1) continue; g.globalAlpha = k; g.save(); g.translate(o.x, o.y); const z = Math.sin(q * Math.PI) * o.s; g.scale(z, z); g.rotate(q * .8); g.fillStyle = GOLD; g.fill(STAR); g.restore() } }) }
  function Clouds(): Passing { const all = list(4, (i) => ({ x: -1.7 + i * 1.05, y: 1.3 + (i % 2) * .42, s: rnd(.7, .95) * (big ? 1.5 : 1) })); return passes(3.4, (t, _, k) => { g.fillStyle = dark ? "#5C6B62" : "#AEBBB3"; for (const c of all) { const x = (c.x + t * .5) * tall, side = Math.max(0, 1 - Math.abs(x) / (tall * 1.6)); cloud(W / 2 + x, floor - tall * c.y, c.s, .95 * k * Math.min(1, side * 2.5)) } }) }
  /** Waves of alarm around it, and the mark above. */
  function Alarm(): Passing { return passes(3.3, (t, _, k) => { const x = W / 2, y = floor - tall * .5; g.strokeStyle = dark ? "#FF9C85" : RED; for (let n = 0; n < 3; n++) { const q = ((t - .7) * .8 + n / 3) % 1; if (t < .7 + n * .25) continue; g.globalAlpha = (1 - q) * .55 * k; g.lineWidth = 3; g.beginPath(); g.arc(x, y, half * (1.1 + q * 1.1), Math.PI * 1.08, Math.PI * 1.92); g.stroke() } const s = (big ? 1.5 : 1) * Math.min(1, Math.max(0, (t - .7) * 4)); g.globalAlpha = k; g.save(); g.translate(x, floor - tall - 16 - Math.abs(Math.sin(t * 6)) * 7); g.scale(s, s); g.fillStyle = dark ? "#FF9C85" : RED; g.beginPath(); g.roundRect(-4, -30, 8, 20, 4); g.fill(); g.beginPath(); g.arc(0, -3, 4.5, 0, 7); g.fill(); g.restore() }) }

  const SCENES: Record<Kind, () => Scene> = { cold: Cold, chill: Chill, hail: Hail, wind: Gale, heat: Heat, leave: Leave, rain: Rain, soak: Soak, snow: Snow, after: After, blight: Blight, pick: Jump, plant: Sprouts, month: Leaves, bugs: Bugs, fresh: Sparks, inside: Inside, feed: Grains, cure: Plus, better: Hearts, back: Confetti, offline: Clouds, unsaved: Alarm, off: Zzz, copy: Alarm, version: Sparks }
  return SCENES[kind]()
}

export interface Playing { /** It fades, and its words with it. */ leave(): void; stop(): void }
/** Plays it on this canvas, which fills the screen, until it is over or stopped. A page out of sight asks for no pictures, so nothing is drawn there. */
export function play(canvas: HTMLCanvasElement, kind: Kind, o: Omit<Stage, "g" | "W" | "H" | "floor">, over: () => void): Playing {
  const g = canvas.getContext("2d")!, t0 = performance.now(), full = FULL.has(kind)
  let W = 0, H = 0, scene: Scene, before = t0, left = 0, asked = 0
  function frame(now: number): void {
    const dt = Math.max(0, Math.min(.05, (now - before) / 1000)); before = now; g.clearRect(0, 0, W, H)
    const going = scene(o.calm ? 9 : Math.max(0, now - t0) / 1000, dt, left ? Math.max(0, 1 - (now - left) / 420) : 1); g.globalAlpha = 1
    if (going === false) { stop(); over() } else if (!o.calm) asked = requestAnimationFrame(frame)
  }
  function fit(): void {
    const w = canvas.parentElement!.clientWidth, h = canvas.parentElement!.clientHeight
    // the bar of a browser that comes and goes while one scrolls is no other screen
    if (w === W && (h === H || !full)) return
    W = w; H = h; const r = Math.min(2, devicePixelRatio || 1), nav = document.querySelector("nav")?.getBoundingClientRect()
    canvas.width = W * r; canvas.height = H * r; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`; g.setTransform(r, 0, 0, r, 0, 0)
    scene = sceneOf(kind, { ...o, g, W, H, floor: nav && nav.top > H / 2 ? nav.top : H })
    cancelAnimationFrame(asked); asked = requestAnimationFrame(frame)
  }
  const seen = new ResizeObserver(fit)
  function stop(): void { cancelAnimationFrame(asked); seen.disconnect() }
  fit(); seen.observe(canvas.parentElement!)
  return { leave() { left = performance.now() }, stop }
}
