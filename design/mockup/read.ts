// What is on the screen, as components and layers with their places. Runs in the page: nothing from outside.
type Layer = Record<string, unknown> & { k: string; x: number; y: number; w: number; h: number; in?: Layer[] }

export function read(iconOf: Record<string, string>): Layer {
  const root = getComputedStyle(document.documentElement), probe = document.body.appendChild(document.createElement("i"))
  const NAMES = ["ground", "ink", "ink2", "line", "act2", "onAct2", "act", "onAct", "water", "leaf", "bad", "bloom", "sun", "shade"], STYLES = ["big", "title", "heading", "name", "lead", "button", "strong", "body", "small", "tab"]
  const colours = new Map<string, string>(), styles = new Map<string, string>()
  for (const n of NAMES) { probe.style.color = `var(--${n})`; const c = getComputedStyle(probe).color; if (!colours.has(c)) colours.set(c, n) }
  for (const n of STYLES) { probe.style.font = `var(--${n})`; const c = getComputedStyle(probe), key = `${c.fontSize} ${c.lineHeight} ${c.fontWeight}`; if (!styles.has(key)) styles.set(key, n) }
  probe.remove()
  const colour = (c: string) => colours.get(c) ?? (/, 0\)$/.test(c) ? null : c), clear = "rgba(0, 0, 0, 0)"
  const style = (c: CSSStyleDeclaration) => styles.get(`${c.fontSize} ${c.lineHeight} ${c.fontWeight}`) ?? styles.get(`${c.fontSize} ${c.lineHeight} 400`) ?? "body"
  const words = (e: Element | null | undefined) => (e as HTMLElement | null | undefined)?.innerText.trim() ?? ""
  const icon = (e: Element | null | undefined) => { const d = e?.querySelector("svg.icon path")?.getAttribute("d") ?? (e?.matches("svg.icon") ? e.querySelector("path")!.getAttribute("d") : null); return d ? iconOf[d] : undefined }
  const rect = (e: Element) => { const r = e.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height } }
  const photo = (e: Element) => ({ of: (e as HTMLElement).dataset.plant ?? "", shot: !!e.querySelector("img"), mark: e.querySelector(".sprout") ? "watered" : e.querySelector(".nap") ? "moist" : "" })
  /** The picture of a person: their photo, the name of a drawing, or their letter. */
  const who = (e: Element | null) => (e ? (e.querySelector("img") ? "photo" : e.querySelector<SVGElement>("svg[data-drawing]")?.dataset.drawing ?? words(e)) : undefined)
  /** The lines of a text as they broke here: another program must not break them elsewhere. */
  const text = (e: Element, from: Node = e): Layer => {
    const c = getComputedStyle(e), range = document.createRange(); range.selectNodeContents(from)
    const lines: { top: number; text: string }[] = [], each = document.createTreeWalker(from, NodeFilter.SHOW_TEXT)
    let left = Infinity, right = 0, top = Infinity, bottom = 0
    for (let n = from.nodeType === 3 ? from : each.nextNode(); n; n = from.nodeType === 3 ? null : each.nextNode()) for (let i = 0; i < n.textContent!.length; i++) {
      range.setStart(n, i); range.setEnd(n, i + 1)
      const r = range.getBoundingClientRect(); if (!r.width && !r.height) continue
      const line = lines.at(-1); if (!line || Math.abs(line.top - r.top) > 6) lines.push({ top: r.top, text: n.textContent![i]! }); else line.text += n.textContent![i]!
      left = Math.min(left, r.left); right = Math.max(right, r.right); top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom)
    }
    const height = parseFloat(c.lineHeight), middle = (top + bottom) / 2, h = Math.max(1, lines.length) * height, align = c.textAlign === "center" ? "center" : c.textAlign === "right" ? "right" : "left"
    return { k: "text", x: left + scrollX, y: middle - h / 2 + scrollY, w: right - left, h, lines: lines.map((l) => l.text.trim()), style: style(c), color: colour(c.color), align, ...(c.textDecorationLine !== "none" && { under: true }), ...(Number(c.opacity) < 1 && { faint: Number(c.opacity) }) }
  }
  const broken = (e: Element | null) => (e ? (text(e).lines as string[]).join("\n") : "")
  const layers = (e: Element): Layer[] => [...e.childNodes].flatMap((n) => (n.nodeType === 1 ? layer(n as Element) : n.nodeType === 3 && n.textContent!.trim() ? [text(e, n)] : []))
  function layer(e: Element): Layer[] {
    const c = getComputedStyle(e)
    if (c.display === "contents") return layers(e)
    if (c.display === "none" || c.visibility === "hidden" || e.id === "fx") return []
    const at = rect(e)
    if (at.w < 2 || at.h < 2) return []
    const is = (s: string) => e.matches(s), kind = (k: string, more: object = {}): Layer[] => [{ k, ...at, ...more } as Layer]
    // the bar at the top also says which family is open, and its list opens from there
    if (is("nav")) return [...[...e.querySelectorAll("dialog[open]")].flatMap(layer), ...kind("nav", { family: words(e.querySelector("button.bar")), on: e.querySelector("[aria-current]")?.getAttribute("href"), tabs: [...e.querySelectorAll("a")].map((a) => ({ text: words(a), icon: icon(a), on: a.hasAttribute("aria-current") })) })]
    if (is(".bar")) return kind("bar", { back: !!e.querySelector("svg.icon"), action: words(e.querySelector(".do")) })
    if (is(".row")) {
      const acts = [...e.querySelectorAll(".act > *")], tile = e.querySelector(".tile"), pic = e.querySelector(".photo"), open = e.querySelector(".open")!, act = e.querySelector(".act")
      const what = open.firstElementChild!, over = rect(what), after = rect(e.querySelector(".words")!)
      // a photo with its words below; or what can be done right after the words, which is then where the row ends
      const card = over.y + over.h <= after.y + 1 && { ...over, icon: icon(what.matches(".tile") ? what : null), photos: (what.matches(".mosaic") ? [...what.children] : what.matches(".photo") ? [what] : []).map((p) => ({ ...rect(p), ...photo(p) })) }
      const near = !card && !!act && getComputedStyle(act).marginLeft === "0px" && { near: true, w: rect(act).x + rect(act).w - at.x }
      return kind("row", { ...near, card,  title: broken(e.querySelector(".words b")), detail: broken(e.querySelector(".words span")), icon: icon(tile), who: who(e.querySelector(".avatar")), photo: pic ? photo(pic) : undefined, line: getComputedStyle(e, "::before").content !== "none" && getComputedStyle(e, "::before").display !== "none", below: !card && !!act && act.getBoundingClientRect().top >= open.getBoundingClientRect().bottom - 13, acts: acts.map((a) => ({ text: words(a), kind: a.matches(".small.second") ? "quiet" : a.matches(".small") ? "small" : "link" })) })
    }
    if (is(".fact")) return kind("fact", { who: who(e.querySelector(".avatar")), label: broken(e.querySelector("span")), value: broken(e.querySelector("b")), go: is("button"), under: c.flexDirection === "column", quiet: !!e.querySelector("b.open"), line: c.boxShadow !== "none" })
    if (is("[role=switch]")) return kind("switch", { label: words(e), near: /start$/.test(c.justifyContent), on: e.getAttribute("aria-checked") === "true", line: c.boxShadow !== "none" })
    if (is("label:has(> select)")) return kind("pick", { label: words(e).split("\n")[0], value: (e.querySelector("select")!.selectedOptions[0] ?? { text: "" }).text, line: c.boxShadow !== "none" })
    if (is("section > header, dialog header")) return kind("group", { near: /start$/.test(c.justifyContent), title: words(e.querySelector("h2")), action: words(e.querySelector("button")), close: icon(e.querySelector("button")) === "close" })
    if (is("label:has(> input)")) { const i = e.querySelector("input")!; return kind("field", { text: i.type === "date" && i.value ? i.value.split("-").reverse().join("/") : i.value || i.placeholder, empty: !i.value, icon: icon(e) }) }
    if (is("input[type=range]")) { const i = e as HTMLInputElement; return kind("range", { at: (Number(i.value) - Number(i.min)) / (Number(i.max) - Number(i.min)) }) }
    if (is("input:not([type=file])")) { const i = e as HTMLInputElement; return kind("field", { text: i.value || i.placeholder, empty: !i.value }) }
    if (is(".photo")) return kind("photo", { ...photo(e), large: is(".large"), ring: !!e.closest("[aria-current=true]") })
    if (is(".avatar")) return kind("avatar", { of: who(e) })
    if (is("button:has(> svg[data-drawing])")) return kind("avatar", { of: who(e), ring: is("[aria-pressed=true]") })
    if (is("[role=application]")) return kind("crop", { photo: rect(e.querySelector("img")!), hole: rect(e.querySelector(".hole")!), corner: parseFloat(c.borderRadius) })
    if (is("button") && e.querySelector(":scope > b") && !is(".fact")) return kind("option", { /* its words are on the margin, its mark goes around them */ x: at.x + 12, w: at.w - 24, title: words(e.querySelector("b")), detail: words(e.querySelector("span")), on: e.getAttribute("aria-checked") === "true" })
    if (is("[role=radiogroup] > button, .signs > button")) return kind("choice", { text: words(e), on: [e.getAttribute("aria-checked"), e.getAttribute("aria-pressed")].includes("true") || is(".more") })
    if (is("button, a") && !e.querySelector(".photo") && e.children.length === 0) {
      const bg = colour(c.backgroundColor)
      if (bg && c.backgroundColor !== clear) return kind(at.h < 50 && c.display !== "block" ? "small" : "button", { text: words(e), as: { act2: "Second", bad: "Takes away" }[bg] ?? "Main" })
      return kind("link", { text: words(e), tone: colour(c.color), align: c.textAlign, ...(c.textDecorationLine !== "none" && { under: true }) })
    }
    if (is("svg.icon")) return kind("icon", { icon: icon(e), tone: colour(c.color) })
    if (is("svg.pot")) return kind("pot", { step: e.querySelectorAll('path[fill="var(--leaf)"], path[fill="var(--act)"]').length + (e.querySelectorAll("circle").length > 2 ? 2 : 0) })
    if (is("li[data-soil]")) return kind("day", { soil: (e as HTMLElement).dataset.soil, day: words(e), today: is("[aria-current]") })
    if (is("svg")) return kind("shape", { paths: [...e.querySelectorAll("path")].map((p) => p.getAttribute("d")), box: e.getAttribute("viewBox") })
    const inside = layers(e), fill = c.backgroundColor === clear ? null : colour(c.backgroundColor)
    // over everything, the menu too; what is behind its words is a picture (app.ts)
    if (is("dialog.storm")) return [{ k: "storm", x: 0, y: 0, w: innerWidth, h: innerHeight, in: [...e.querySelectorAll("h2, p, figure .photo, figcaption, .ok")].flatMap((x) => (x.matches(".ok") ? [{ k: "ok", ...rect(x), text: words(x), on: getComputedStyle(x).color } as Layer] : x.matches(".more") ? [{ k: "more", ...rect(x), text: words(x) } as Layer] : x.matches(".photo") ? layer(x) : [{ ...text(x), color: "#FFFFFF", align: getComputedStyle(x).textAlign === "center" ? "center" : "left" }])) }]
    if (is("dialog")) return [{ k: "shade", x: 0, y: 0, w: innerWidth, h: innerHeight }, { k: "sheet", ...at, in: inside } as Layer]
    const name = is("section") ? "section" : is(".facts") ? "facts" : is(".half") ? "half" : is(".page") ? "page" : is(".pin") ? "pin" : ""
    const line = / 1px 0px 0px 0px inset$/.test(c.boxShadow) ? "left" : / 0px 1px 0px 0px inset$/.test(c.boxShadow) ? "top" : null, colourful = fill && fill !== "ground"
    return colourful || line || name ? [{ k: "box", ...at, name: name || "box", fill: colourful ? fill : null, line, in: inside } as Layer] : inside
  }
  return { k: "screen", x: 0, y: 0, w: innerWidth, h: innerHeight, in: [...layers(document.getElementById("app")!), ...[...document.querySelectorAll("body > dialog[open]")].flatMap(layer)] }
}

/** Colours, light and dark, and text styles, as style.css has them. */
export function tokens(): { colours: Record<string, [string, string]>; text: Record<string, [number, number, number]> } {
  const rules = [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r): r is CSSStyleRule => r instanceof CSSStyleRule), of = (selector: string) => rules.filter((r) => r.selectorText === selector).map((r) => r.style)
  const light = of(":root"), dark = of(':root[data-look="dark"]'), value = (from: CSSStyleDeclaration[], name: string) => from.map((s) => s.getPropertyValue(name).trim()).find(Boolean)
  const all = light.flatMap((s) => [...s]).filter((n) => n.startsWith("--"))
  const full = (h: string) => (h.length === 4 || h.length === 5 ? `#${[...h.slice(1)].map((c) => c + c).join("")}` : h).toUpperCase()
  return {
    colours: Object.fromEntries(all.filter((n) => value(light, n)?.startsWith("#")).map((n) => [n.slice(2), [full(value(light, n)!), full(value(dark, n) ?? value(light, n)!)]])),
    text: Object.fromEntries(all.flatMap((n) => { const m = /^(\d+) (\d+)px\/(\d+)px/.exec(value(light, n) ?? ""); return m ? [[n.slice(2), [Number(m[2]), Number(m[3]), Number(m[1])]]] : [] })) as unknown as Record<string, [number, number, number]>,
  }
}
