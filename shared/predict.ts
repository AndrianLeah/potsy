/** Predicts when a pot will be dry enough to water. It starts from a common base and learns from every answer.
 *  Time is counted in "typical days": a hot day counts for more than one, a cool one for less.
 *  A belief is a weight for each possible speed of the pot, from 5 times faster to 5 times slower than the base. */
export type Belief = number[];
const N = 61, SPAN = 1.6, STEP = 2 * SPAN / (N - 1), at = (j: number) => -SPAN + j * STEP;
const SPREAD = .2;    // how much one drying differs from the next in the same pot
const SLIP = .06;     // answers given by habit
const BULK_SLIP = .5; // "all watered": nobody felt each pot
const DRIFT = .07;    // plants grow and rooms change
const REPOT = .35, PLACE = .25;
/** Where the common base comes from, and how far off it may be: every plant has a family, so one of these always exists. */
export const LEVEL = { species: .4, genus: .5, type: .6, family: .75 };
export type Level = keyof typeof LEVEL;

const phi = (z: number) => { // normal cumulative, Abramowitz and Stegun 26.2.17
  const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - d : d;
};
const norm = (w: number[]) => { const s = w.reduce((a, b) => a + b, 0); return w.map(v => v / s); };
const blur = (w: Belief, sd: number) => { const r = Math.ceil(3 * sd / STEP), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-(((i - r) * STEP / sd) ** 2) / 2));
  return norm(w.map((_, j) => k.reduce((s, v, i) => s + v * (w[j + i - r] ?? 0), 0))); };
const dry = (x: number, base: number) => x <= 0 ? new Array(N).fill(0) : Array.from({ length: N }, (_, j) => phi((Math.log(x / base) - at(j)) / SPREAD));

/** A new plant: the common base, corrected by what the neighbours in the same place have taught. */
export const start = (level: Level = "species", place = 0): Belief => norm(Array.from({ length: N }, (_, j) => Math.exp(-(((at(j) - place) / LEVEL[level]) ** 2) / 2)));
/** Watered at x, still moist at lo (0 if nobody checked before); bulk: "all watered". */
export function water(w: Belief, base: number, x: number, lo = 0, bulk = false): Belief {
  const a = dry(Math.min(lo, x), base), b = dry(x, base), slip = bulk ? BULK_SLIP : SLIP;
  return blur(norm(w.map((v, j) => v * (slip + (1 - slip) * (b[j] - a[j])))), DRIFT);
}
export const repot = (w: Belief) => blur(w, REPOT);
/** Chance that the pot is dry by x, knowing it was still moist at lo. */
export function chance(w: Belief, base: number, x: number, lo = 0) { const a = dry(lo, base), b = dry(Math.max(x, lo), base); let up = 0, all = 0; for (let j = 0; j < N; j++) { up += w[j]! * (b[j]! - a[j]!); all += w[j]! * (1 - a[j]!); } return all < 1e-9 ? 1 : up / all; }
/** Typical days at which that chance reaches q: when to ask. */
export function when(w: Belief, base: number, q = .5, lo = 0) { let a = lo, b = Math.max(lo, base) * Math.exp(SPAN + 3 * SPREAD); for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (chance(w, base, m, lo) < q) a = m; else b = m; } return b; }
/** Log speed against the base, and how uncertain it still is. */
export function speed(w: Belief) { let m = 0, v = 0; for (let j = 0; j < N; j++) m += w[j]! * at(j); for (let j = 0; j < N; j++) v += w[j]! * (at(j) - m) ** 2; return { m, sd: Math.sqrt(v) }; }
export const placeOf = (pots: { m: number; sd: number }[]) => { let a = 0, b = 1 / PLACE ** 2; for (const p of pots) if (p.sd < .4) { const k = 1 / (p.sd ** 2 + .35 ** 2); a += k * p.m; b += k; } return a / b; };
/** How sure to be that it is dry before asking: earlier for plants that suffer when dry and while the pot is new to the app, later for succulents, which rot when wet. */
export const caution = (w: Belief, kind: "thirsty" | "normal" | "dry" = "normal") => { const q = { thirsty: .35, normal: .5, dry: .7 }[kind]; return speed(w).sd > .34 ? q * .7 : q; };
/** Unlike itself: past holds the speed after each watering. Negative: dries faster than it used to. */
export function changed(past: number[], back = 6, limit = .4) { const n = past.length; if (n < back + 4) return 0; const old = past.slice(n - back - 3, n - back).reduce((a, b) => a + b, 0) / 3, d = past[n - 1]! - old; return Math.abs(d) > limit ? d : 0; }
/** The first waterings teach how the pot dries: until then a quick one only looks as if it had changed. */
const LEARNT = 4;
/** Dries sooner than it used to: since which entry of `past`, and how fast it was before. It stays so while the pot goes on like this, until it is almost as it was. */
export function sooner(past: number[]): { at: number; was: number } | undefined {
  let is: { at: number; was: number } | undefined
  past.forEach((now, at) => {
    if (is) { if (now - is.was > -.3) is = undefined; return }
    const by = changed(past.slice(LEARNT, at + 1))
    if (by < 0) is = { at, was: now - by }
  })
  return is
}
