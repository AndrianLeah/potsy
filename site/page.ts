// One page of the website, whole without any script: site.css and client.ts make it move.
import { SITE } from "../shared/version.ts"
import { can, cloud, drops, edge, face, hills, little, logo, moon, plant, type PlantName, stage, stars, suitcase, twig } from "./art.ts"
import { WORDS, type Words } from "./words.ts"

const REPO = "https://github.com/andrianleah/potsy", FORK = `${REPO}/fork`, CLOUDFLARE = "https://dash.cloudflare.com/?to=/:account/workers-and-pages/create"
export const DEPLOY = "npm run setup"
/** The sky and the ground, from night (0) to day (1): client.ts mixes them in between. */
export const SKY: [number, string][] = [[0, "#221F3D"], [.14, "#2E2648"], [.32, "#533554"], [.62, "#E89A6A"], [.82, "#FFD08F"], [1, "#BFE6F5"]], GROUND: [number, string][] = [[0, "#17331F"], [.32, "#24523A"], [.62, "#3F8A55"], [1, "#5CC47C"]]
/** What hour it is in each chapter. */
export const HOURS = [0, .14, .32, .62, .82, 1]
export function ramp(stops: [number, string][], at: number): string {
  const i = Math.max(1, stops.findIndex(([s]) => at <= s)), [a, c] = stops[i - 1]!, [b, d] = stops[i]!, t = Math.min(1, Math.max(0, (at - a) / (b - a)))
  return `#${[1, 3, 5].map((k) => { const x = parseInt(c.slice(k, k + 2), 16), y = parseInt(d.slice(k, k + 2), 16); return Math.round(x + (y - x) * t).toString(16).padStart(2, "0") }).join("")}`
}
const STONE: [number, string][] = [[0, "#9AA1AB"], [.5, "#C4B9B4"], [1, "#DDDFD6"]], SHADE: [number, string][] = [[0, "#666D70"], [.5, "#807B73"], [1, "#8F9388"]]

const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), lines = (all: readonly string[]) => all.map(safe).join(" <br>")
const hour = (at: number) => `style="--sky:${ramp(SKY, at)};--ground:${ramp(GROUND, at)};--stone:${ramp(STONE, at)};--shade:${ramp(SHADE, at)};--on:${at < .5 ? "#FFF6E6" : "#10261A"}"`
const go = (href: string, text: string, kind = "", more = "") => `<a class="button ${kind}" href="${href}"${href.startsWith("http") ? ' target="_blank" rel="noopener"' : ""}${more}>${safe(text)}</a>`
const note = (title: string, line: string) => `<div class="note"><span class="app">${logo()}</span><span><b>${safe(title)}</b><span>${safe(line)}</span></span></div>`
const hole = (inside: string, kind = "") => `<span class="hole ${kind}">${inside}</span>`
const mound = '<svg class="mound" viewBox="0 0 320 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30Q160-22 320 30Z"/></svg>'
const NAMES = ["lemon", "basil", "cactus", "ficus"] as const satisfies PlantName[]

function hero(t: Words): string {
  // the cactus, the shortest, stands under the button
  const graves = (["cactus", "basil", "lemon", "ficus"] as const).map((n) => `<div class="grave ${n}">${hole(plant(n), "root")}${hole(`<button class="stone" type="button" data-saved="${safe(t.plants[n].saved)}"><b>${safe(t.plants[n].name)}</b><span>${lines(t.plants[n].why)}</span></button>`, "rock")}${mound}${twig()}</div>`).join("")
  return `<section class="scene hero" ${hour(0)}>${stars(130, 3, [3, 0, 71, 82], "wide")}${stars(40, 5, [0, 0, 0, 0], "tall")}<div class="in"><div class="words"><h1>${lines(t.hero)}</h1><p data-line aria-live="polite">${safe(t.touch)}</p>${go("#install", t.get, "", " data-get")}</div>${graves}</div><p class="hint" aria-hidden="true">${safe(t.hint)}</p></section>`
}
function chapter(t: Words, n: (typeof NAMES)[number], i: number): string {
  const p = t.plants[n], at = HOURS[i + 1]!, left = i % 2 === 0, sky = at < .5 ? stars(130, i + 7, left ? [57, 32, 98, 100] : [2, 32, 46, 100], "wide") + stars(40, i + 11, [0, 0, 0, 0], "tall") : ""
  const extra = { lemon: `<span class="snow" aria-hidden="true">${Array.from({ length: 34 }, (_, k) => `<i style="--at:${(k * 37) % 100}%;--late:${((k * 0.53) % 6).toFixed(2)};--size:${6 + (k * 7) % 9}"></i>`).join("")}</span>`, basil: "", cactus: `<button class="can" type="button" aria-label="${safe(t.can)}">${can()}${drops()}</button>`, ficus: `<span class="case">${suitcase()}</span>` }[n]
  return `<section class="scene ${n} ${left ? "left" : "right"}" ${hour(at)}>${sky}<div class="in">${n === "lemon" ? extra : ""}<div class="words"><h2>${lines(p.head)}</h2><p>${safe(p.text)}</p>${note(...p.note)}</div><div class="grave big ${n}"><div class="stone"><b>${safe(p.name)}</b><span>${lines(p.why)}</span></div>${mound}${hole(plant(n), "root")}</div>${n === "lemon" ? "" : extra}</div></section>`
}
const day = (t: Words) => `<section class="scene day" ${hour(1)}><div class="in"><div class="words"><h2 class="display">${lines(t.day.head)}</h2><p>${safe(t.day.text)}</p>${go("#install", t.get, "dark")}</div>${NAMES.map((n) => `<div class="grave alive ${n}">${hole(plant(n), "root")}</div>`).join("")}</div></section>`

function today(t: Words): string {
  const row = (n: (typeof NAMES)[number], state: string) => { const name = safe(t.plants[n].name); return `<li class="row" data-row data-state="${safe(state)}"><span class="tile">${face(n)}</span><span class="what"><b>${name}</b><span data-says>${safe(state)}</span></span><span class="acts"><button type="button" class="quiet" data-did="moist" aria-label="${safe(t.app.moist)}, ${name}">${safe(t.app.moist)}</button><button type="button" class="soft" data-did="watered" aria-label="${safe(t.app.watered)}, ${name}">${safe(t.app.watered)}</button><button type="button" class="quiet" data-undo hidden aria-label="${safe(t.app.undo)}, ${name}">${safe(t.app.undo)}</button></span></li>` }
  return `<section class="part grass" id="today"><div class="page two"><div class="words"><h2>${lines(t.today.head)}</h2><p data-said aria-live="polite">${safe(t.today.text)}</p><button class="button dark small" type="button" data-again hidden>${safe(t.today.again)}</button></div>
<div class="phone" role="group" aria-label="${safe(t.today.label)}"><div class="screen"><header><span><b>${safe(t.app.today)}</b><span data-check>${safe(t.app.toCheck[3]!)}</span></span>${little()}</header><h3>${safe(t.today.places[0])}</h3><ul>${row("lemon", t.app.likely)}${row("basil", t.app.maybe)}</ul><h3>${safe(t.today.places[1])}</h3><ul>${row("ficus", t.app.likely)}</ul><h3>${safe(t.today.later)}</h3><ul><li class="row"><span class="tile">${face("cactus")}</span><span class="what"><b>${safe(t.plants.cactus.name)}</b><span>${safe(t.today.places[1])}</span></span></li></ul></div></div></div>
<ul class="page signs">${t.more.map((m) => `<li><span>${lines(m)}</span></li>`).join("")}</ul></section>`
}
const yours = (t: Words) => `<section class="part grass" id="yours"><div class="page two"><div class="words"><h2>${lines(t.yours.head)}</h2><p>${safe(t.yours.text)}</p><label><span>${safe(t.yours.field)}</span><input type="text" maxlength="16" autocomplete="off" spellcheck="false" enterkeyhint="done"></label><h3>${safe(t.yours.what)}</h3><div class="causes">${t.yours.causes.map(([cause, answer]) => `<button type="button" aria-pressed="false" data-cause="${safe(answer)}">${safe(cause)}</button>`).join("")}</div><p data-answer aria-live="polite"></p>${go("#install", t.yours.next(t.yours.it), "dark", " data-next hidden")}</div>
<div class="grave big own"><div class="stone"><b>${safe(t.yours.field)}</b><span></span></div>${mound}${hole(plant("basil"), "root")}</div></div></section>`

const install = (t: Words) => `<section class="part cream" id="install">${edge()}<div class="page"><div class="two"><div class="words"><h2><span>${safe(t.install.head[0])}</span> <br><span data-with>${safe(t.install.head[1])}</span></h2><p>${safe(t.install.text)}</p>${go(FORK, t.install.go, "dark")}<p class="small">${safe(t.install.need)}</p></div><div class="fresh" aria-hidden="true"><b class="tag">${safe(t.install.tag)}</b>${stage(1, true)}</div></div>
<ol class="steps">${t.install.steps.map(([title, text], i) => `<li>${hole(stage(i as 0 | 1 | 2), "root")}<h3>${i + 1}. ${safe(title)}</h3><p>${safe(text)}</p>${i === 1 ? `<span class="code"><code>${DEPLOY}</code><button type="button" data-copy="${safe(t.install.copied)}">${safe(t.install.copy)}</button></span><a class="link" href="${CLOUDFLARE}" target="_blank" rel="noopener">${safe(t.install.open)}</a>` : ""}</li>`).join("")}</ol>
<a class="link" href="${REPO}#install-it">${safe(t.install.guide)}</a></div></section>`

const update = (t: Words, version: string) => { const next = version.replace(/^(\d+)\.(\d+)\..*$/, (_, a: string, b: string) => `${a}.${Number(b) + 1}.0`); return `<section class="part mint" id="update">${edge(-1)}<div class="page two"><div class="words"><h2>${lines(t.update.head)}</h2><p>${safe(t.update.text)}</p><ol>${t.update.steps.map((s) => `<li>${safe(s)}</li>`).join("")}</ol></div><div class="news">${note(t.update.card[0].replace("{next}", next), t.update.card[1])}<h3>${safe(t.update.news)}</h3><dl>${Object.entries(t.update.versions).map(([v, what]) => `<dt><b>${v}</b></dt><dd>${safe(what)}</dd>`).join("")}</dl></div></div></section>` }

const last = (t: Words) => `<section class="part grass" id="last">${edge()}<div class="page two"><div class="words"><h2 class="display">${lines(t.last.head)}</h2><p>${safe(t.last.text)}</p>${go(FORK, t.get, "dark")}</div><div class="grave big empty"><div class="stone"></div>${mound}${hole(plant("daisy"), "root")}</div></div></section>`

export function page(lang: "en" | "it", version: string): string {
  const t = WORDS[lang], up = lang === "it" ? "../" : "", here = `${SITE}${lang === "it" ? "it/" : ""}`, there = lang === "it" ? "../" : "it/"
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${safe(t.title)}</title>
<meta name="description" content="${safe(t.about)}">
<meta name="theme-color" content="#221F3D">
<link rel="canonical" href="${here}">
<link rel="alternate" hreflang="en" href="${SITE}">
<link rel="alternate" hreflang="it" href="${SITE}it/">
<link rel="alternate" hreflang="x-default" href="${SITE}">
<meta property="og:type" content="website"><meta property="og:url" content="${here}"><meta property="og:title" content="${safe(t.title)}"><meta property="og:description" content="${safe(t.about)}"><meta property="og:image" content="${SITE}og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${up}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}180.png">
<link rel="preload" href="${up}flex.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}site.css">
<script src="${up}site.js"></script>
</head>
<body>
<a class="skip" href="#what">${safe(t.menu.skip)}</a>
<nav aria-label="${safe(t.menu.label)}"><div><a class="brand" href="#top">${logo()}Potsy</a><span class="menu"><a href="#what">${safe(t.menu.what)}</a><a href="#install">${safe(t.menu.install)}</a><a href="#update">${safe(t.menu.update)}</a><a href="${REPO}">GitHub</a></span><a class="lang" href="${there}" hreflang="${lang === "it" ? "en" : "it"}" lang="${lang === "it" ? "en" : "it"}">${safe(t.other)}</a>${go("#install", t.menu.get, "small")}</div></nav>
<main>
<div class="walk" id="top"><span class="anchor" id="what"></span><div class="stage" ${hour(0)}><div class="sky" aria-hidden="true">${moon()}<span class="sun"></span>${cloud()}${cloud()}</div>${hills("far", 7, 44, 4)}<div class="world">${hills("near", 14, 15, 9)}${hero(t)}${NAMES.map((n, i) => chapter(t, n, i)).join("")}${day(t)}</div></div></div>
${today(t)}
${yours(t)}
${install(t)}
${update(t, version)}
${last(t)}
</main>
<footer>${edge(-1)}<div class="page"><a href="https://github.com/AndrianLeah">${safe(t.foot.by)} Andrian Leah</a><a href="${REPO}">${safe(t.foot.star)}</a><a href="${REPO}/blob/main/LICENSE">${safe(t.foot.licence)}</a><a href="${there}" hreflang="${lang === "it" ? "en" : "it"}">${safe(t.foot.language)}</a></div></footer>
<script type="application/json" id="words">${JSON.stringify({ app: t.app, all: t.allBack, saved: t.saved, said: Array.from({ length: 60 }, (_, i) => `${t.today.said(i + 1)} ${t.today.family}`), next: t.yours.next("{name}"), it: t.yours.it, with: t.install.with, one: t.install.head[1], field: t.yours.field, tag: t.install.tag }).replace(/</g, "\\u003c")}</script>
</body>
</html>
`
}
