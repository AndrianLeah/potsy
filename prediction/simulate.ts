/** Tests the model on made-up homes that do NOT follow its assumptions.
 *  node prediction/simulate.ts weather.json [species|genus|type|family: how good the base is] [thirsty|normal|dry] [homes] [seed] */
import fs from "node:fs";
import { start, water, chance, when, speed, placeOf, caution, changed, LEVEL, type Level } from "../shared/predict.ts";
const W = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).daily as Record<string, number[]>, ET = W.et0_fao_evapotranspiration, RAIN = W.precipitation_sum, RAD = W.shortwave_radiation_sum;
const FROM = (process.argv[3] ?? "species") as Level, OFF = LEVEL[FROM], KIND = (process.argv[4] ?? "normal") as "thirsty" | "normal" | "dry", HOMES = Number(process.argv[5] ?? 20), SEED = Number(process.argv[6] ?? 7), DAYS = 400, DRY = .38;
let seed = SEED; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / (a.length || 1), radMean = mean(RAD);
/** What the app knows: outdoors the published reference evapotranspiration, indoors only the light of the season. */
const known = (d: number, out: boolean) => out ? Math.max(.12, ET[d] / 3.5) : .7 + .3 * RAD[d] / radMean;
type Rule = "fixed" | "nudge" | "learn"; type Row = { cycle: number; wet: number; late: number };
function home(rule: Rule, rows: Row[], fresh: Row[], al: { hit: number[]; miss: number; wrong: number; quiet: number }) {
  const from0 = Math.floor(rnd() * 300), places = [0, 1, 2, 3].map(i => ({ out: i < 2, rain: i === 1, off: gauss() * OFF * .6 }));
  const pots = Array.from({ length: 20 }, (_, i) => { const pl = places[i % 4], base = [4, 7, 7, 10, 18][Math.floor(rnd() * 5)] * (pl.out ? .7 : 1);
    return { pl, i: i % 4, base, T: base * Math.exp(pl.off + gauss() * OFF * .8), level: 1, x: 0, lo: 0, cycle: 0, wet: 0, dryDays: 0, guess: base, wait: Math.round(base), from: i >= 16 ? 200 : 0, light: .2 + rnd() * .6, heat: rnd() * .5,
      jump: i % 5 === 4 ? 230 + Math.floor(rnd() * 60) : 0, jumped: 0, seen: false, w: start(FROM), past: [] as number[] }; });
  const done = (p: typeof pots[0], bulk: boolean) => { p.cycle++;
    if (rule === "learn") { p.w = water(p.w, p.base, p.x, p.lo, bulk); p.past.push(speed(p.w).m); const odd = changed(p.past);
      if (p.jumped && !p.seen && odd < 0) { p.seen = true; al.hit.push(p.cycle - p.jumped); } if (!p.jump && p.past.length >= 10) { al.quiet++; if (odd) { al.wrong++; p.past = []; } } }
    if (rule === "nudge" && !p.wet && !bulk) p.guess *= .94;
    (p.from ? fresh : rows).push({ cycle: p.cycle, wet: p.wet, late: Math.max(0, p.dryDays - 1) });
    p.level = .9 + .1 * rnd(); p.x = p.lo = p.wet = p.dryDays = 0; p.wait = Math.max(1, Math.round(rule === "fixed" ? p.base : p.guess)); };
  for (let t = 0; t < DAYS; t++) { const d = (from0 + t) % RAD.length, bulk = new Set<number>();
    for (const p of pots) { if (t < p.from) continue;
      if (t === p.from && t && rule === "learn") p.w = start(FROM, placeOf(pots.filter(q => q.i === p.i && q !== p && q.cycle).map(q => speed(q.w))));
      if (p.jump && t === p.jump) { p.T /= 1.9; p.jumped = p.cycle; }
      // the real pot: slower as it dries, its own light, heating in winter, growth, noise, rain
      const demand = p.pl.out ? ET[d] / 3.5 * (1 + .15 * gauss()) : 1 - p.light + p.light * RAD[d] / radMean + (RAD[d] < radMean * .5 ? p.heat : 0) + .1 * gauss();
      p.level = Math.max(0, p.level - Math.max(.05, demand) * (1 + .35 * Math.min(1, t / 300)) * (.55 + .9 * p.level) / p.T * .505); p.x += known(d, p.pl.out);
      if (p.pl.rain && RAIN[d] >= 3) { p.level = Math.min(1, p.level + RAIN[d] / 14); p.x = RAIN[d] >= 10 ? 0 : p.x * (1 - RAIN[d] / 12); p.lo = Math.min(p.lo, p.x); if (p.level > DRY) p.dryDays = 0; }
      if (p.level <= DRY) p.dryDays++; p.wait--;
      if (!(rule === "learn" ? chance(p.w, p.base, p.x, p.lo) >= caution(p.w, KIND) : p.wait <= 0) || rnd() > .85) continue;
      if (p.level + gauss() * .05 <= DRY || rnd() < .08) { done(p, false); if (rnd() < .1) bulk.add(p.i); }
      else { p.wet++; p.lo = Math.max(p.lo, p.x); p.wait = 2; if (rule === "nudge") p.guess *= 1.12; } }
    for (const p of pots) if (t >= p.from && bulk.has(p.i) && p.x > 0 && (rule === "learn" ? chance(p.w, p.base, p.x, p.lo) >= .3 : p.wait <= 1)) done(p, true); }
  al.miss += pots.filter(p => p.jumped && p.cycle - p.jumped >= 12 && !p.seen).length;
}
for (const rule of ["fixed", "nudge", "learn"] as Rule[]) { seed = SEED; const rows: Row[] = [], fresh: Row[] = [], al = { hit: [] as number[], miss: 0, wrong: 0, quiet: 0 }; for (let h = 0; h < HOMES; h++) home(rule, rows, fresh, al);
  const show = (n: string, r: Row[]) => console.log(rule.padEnd(6), n.padEnd(14), String(r.length).padStart(6), "waterings | useless checks each", mean(r.map(v => v.wet)).toFixed(2), "| late by >2 days", (100 * mean(r.map(v => v.late > 2 ? 1 : 0))).toFixed(0).padStart(3) + "%", "| mean days dry", mean(r.map(v => v.late)).toFixed(2));
  for (const [n, a, b] of [["1st", 1, 1], ["2nd-3rd", 2, 3], ["4th-6th", 4, 6], ["7th-12th", 7, 12], ["13th on", 13, 999]] as const) show(n, rows.filter(r => r.cycle >= a && r.cycle <= b)); show("added later,1-2", fresh.filter(r => r.cycle <= 2));
  if (rule === "learn") console.log("dries twice as fast: noticed", al.hit.length, "missed", al.miss, "after", mean(al.hit).toFixed(1), "waterings | false alarms", (100 * al.wrong / al.quiet).toFixed(2) + "% of waterings"); }
const w = start("species"); let t1 = performance.now(); for (let i = 0; i < 400; i++) water(w, 6, 6, 4); const u = (performance.now() - t1) / 400; t1 = performance.now(); for (let i = 0; i < 400; i++) when(w, 6, .5, 2); console.log("one answer:", u.toFixed(3), "ms, next date:", ((performance.now() - t1) / 400).toFixed(3), "ms on this PC");
