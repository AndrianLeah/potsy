// What moves on the website. The page is whole without it. No imports: site/build.ts only takes the types out.
type Stops = [number, string][]
{
  const root = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)"), high = matchMedia("(min-height: 520px)"), upright = matchMedia("(max-aspect-ratio: 1/1)")
  const SKY: Stops = [[0, "#221F3D"], [.14, "#2E2648"], [.32, "#533554"], [.62, "#E89A6A"], [.82, "#FFD08F"], [1, "#BFE6F5"]], GROUND: Stops = [[0, "#17331F"], [.32, "#24523A"], [.62, "#3F8A55"], [1, "#5CC47C"]], HOURS = [0, .14, .32, .62, .82, 1]
  // where the moon and the sun are in each chapter, in hundredths of the window: never behind the words
  const WIDE = { moon: [[82, 13], [46, 9], [55, 10], [46, 110], [46, 110], [46, 110]], sun: [[6, 110], [6, 110], [6, 110], [5, 40], [82, 12], [84, 12]] }, TALL = { moon: [[70, 45], [68, 44], [10, 44], [10, 110], [10, 110], [10, 110]], sun: [[72, 110], [72, 110], [72, 110], [68, 47], [64, 44], [76, 10.5]] }
  const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n)), smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), between = (all: number[], x: number) => { const i = Math.min(all.length - 2, Math.floor(x)); return all[i]! + (all[i + 1]! - all[i]!) * (x - i) }
  const ramp = (stops: Stops, at: number) => { const i = Math.max(1, stops.findIndex(([s]) => at <= s)), [a, c] = stops[i - 1]!, [b, d] = stops[i]!, t = clamp((at - a) / (b - a)); return `rgb(${[1, 3, 5].map((k) => { const x = parseInt(c.slice(k, k + 2), 16); return Math.round(x + (parseInt(d.slice(k, k + 2), 16) - x) * t) }).join(" ")})` }
  const mode = () => root.classList.toggle("walks", !calm.matches && high.matches)
  // before the page is drawn, so that it is never seen the other way
  root.classList.add("js"); mode()

  addEventListener("DOMContentLoaded", () => {
    const one = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = document) => from.querySelector<T>(s)!, all = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = document) => [...from.querySelectorAll<T>(s)]
    const said = JSON.parse(one("#words").textContent!) as { app: { watered: string; moist: string; now: string; toCheck: string[] }; all: string; saved: string; said: string[]; next: string; it: string; with: string; one: string; field: string; tag: string }
    const walk = one(".walk"), stage = one(".stage"), scenes = all(".scene"), hero = scenes[0]!, graves = all(".grave", hero), nav = one("nav"), parts = [...all(".part"), one("footer")]
    /** From 0 to 1 once every stone of the opening was touched: then it is morning, and stays so. */
    let dawn = 0, x = 0
    const say = (e: HTMLElement, words: string, on = e) => { if (e.textContent === words) return; e.textContent = words; on.classList.remove("turn"); void on.offsetWidth; on.classList.add("turn") }

    // ---- the walk
// each value goes to the one element that shows it: given to the stage, all of the drawings would inherit it, at every frame
    const world = one(".world"), far = one(".far"), near = one(".near"), moonlight = one(".moon"), sunlight = one(".sun"), clouds = all(".cloud"), starry = scenes.map((s) => all(".stars", s)), mounds = scenes.map((s) => all(".mound", s))
    let tone = ""
    const to = (e: HTMLElement, left: number, top: number) => { e.style.transform = `translate3d(${(left * stage.clientWidth / 100).toFixed(1)}px, ${(top * stage.clientHeight / 100).toFixed(1)}px, 0)` }
    function draw(): void {
      const walks = root.classList.contains("walks"), t = clamp((scrollY - walk.offsetTop) / (walk.offsetHeight - innerHeight)) * 5, i = Math.min(4, Math.floor(t))
      // over the walk the menu is in the sky; further down it takes the colour of what it is on
      const on = parts.findLast((p) => p.getBoundingClientRect().top < 32), bar = on ? getComputedStyle(on).backgroundColor : "transparent"
      let ink = on?.matches("footer") ? "#FFF6E6" : "#10261A"
      if (walks) {
        // it slows down in front of each stone
        x = i + smooth(clamp((t - i - .2) / .6))
        const at = Math.max(between(HOURS, x), dawn * .74), { moon, sun } = upright.matches ? TALL : WIDE, place = (all: number[][], k: 0 | 1) => between(all.map((p) => p[k]!), x), risen = [...moon.slice(0, 3), ...sun.slice(3)], sky = ramp(SKY, at), ground = ramp(GROUND, at), color = at < .5 ? "#FFF6E6" : "#10261A"
        if (color !== tone) stage.style.setProperty("--on", tone = color)
        if (!on) ink = color
        stage.style.backgroundColor = sky; world.style.transform = `translate3d(${(-x * 100 / 6).toFixed(4)}%, 0, 0)`; near.style.setProperty("--ground", ground)
        far.style.transform = `translate3d(${(-x * 13).toFixed(3)}%, 0, 0)`; far.style.setProperty("--ground", ground); far.style.setProperty("--sky", sky)
        // in a morning that came early the sun is where the moon was
        const low = place(sun, 1); to(moonlight, place(moon, 0), place(moon, 1) + dawn * 100); to(sunlight, place(dawn ? risen : sun, 0), low + (place(risen, 1) - low) * dawn)
        clouds.forEach((c, n) => { to(c, (upright.matches ? 58 : n ? 80 : 58) + (5 - x) * (n ? 34 : 22), upright.matches ? 38 : 24 + n); c.style.opacity = String(clamp((at - .95) / .05)) })
        scenes.forEach((s, n) => {
          const close = Math.abs(x - n)
          if (close < 1.2) { for (const m of mounds[n]!) m.style.setProperty("--ground", ground); for (const e of starry[n]!) e.style.opacity = clamp((.46 - at) / .2).toFixed(2) }
          s.classList.toggle("here", close < .4); if (close < .4) seen(s, n)
        })
        if (x > .95) for (const g of graves) g.classList.add("back")
        root.classList.toggle("left-hero", x > .05)
      } else if (!on) ink = getComputedStyle(scenes.findLast((s) => s.getBoundingClientRect().top < 32) ?? hero).getPropertyValue("--on")
      nav.style.setProperty("--go", on?.matches(".mint") ? "#fff" : "var(--mint)"); nav.style.setProperty("--bar", bar); nav.style.setProperty("--on", ink)
    }
    function seen(s: HTMLElement, n: number): void {
      if (s.classList.contains("seen")) return
      s.classList.add("seen")
      if (n) for (const g of all(".grave", s)) g.classList.add("back")
      if (s.matches(".cactus") && !calm.matches) setTimeout(pour, 1300)
    }
    let asked = false
    const later = () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; draw() }) } }
    addEventListener("scroll", later, { passive: true }); addEventListener("resize", later)
    for (const m of [calm, high]) m.addEventListener("change", () => { mode(); draw() })
    // whoever comes here with the keyboard is taken to what they are on
    one(".world").addEventListener("focusin", (e) => { const n = scenes.indexOf((e.target as Element).closest<HTMLElement>(".scene")!); if (root.classList.contains("walks") && Math.abs(x - n) > .3) scrollTo({ top: walk.offsetTop + (walk.offsetHeight - innerHeight) * n / 5, behavior: "instant" }) })

    // ---- what comes back when it is looked at
    const look = new IntersectionObserver((them) => { for (const { target, isIntersecting } of them) if (isIntersecting) { look.unobserve(target); const n = scenes.indexOf(target as HTMLElement); if (n >= 0) seen(target as HTMLElement, n); else target.classList.add("back") } }, { threshold: .45 })
    for (const e of [...all(".signs li"), ...all(".steps li"), one(".empty")]) if (calm.matches) e.classList.add("back"); else look.observe(e)
    if (calm.matches) scenes.forEach(seen); else if (!root.classList.contains("walks")) for (const s of scenes) look.observe(s)

    // ---- the stones
    const line = one("[data-line]"), shown = () => graves.filter((g) => g.offsetWidth)
    for (const g of graves) one(".stone", g).addEventListener("click", (e) => {
      g.classList.add("back"); hero.classList.add("touched"); say(line, (e.currentTarget as HTMLElement).dataset.saved!, line.parentElement!)
      const left = shown().filter((o) => !o.classList.contains("back"))
      if (left.length) { if ((e as PointerEvent).detail === 0) one(".stone", left[0]!).focus(); return }
      setTimeout(() => {
        say(line, said.all, line.parentElement!); one(".hint").textContent = said.saved; line.parentElement!.classList.add("now")
        if (calm.matches) return
        const from = performance.now(), rise = (now: number) => { dawn = smooth(clamp((now - from) / 1800)); draw(); if (dawn < 1) requestAnimationFrame(rise) }; requestAnimationFrame(rise)
      }, calm.matches ? 0 : 1900)
    })

    // ---- the can that has to be put down
    const can = one(".can"), cactus = one(".scene.cactus .grave"), told = one(".scene.cactus .note")
    function pour(): void {
      if (can.classList.contains("pours")) return
      can.classList.add("pours"); setTimeout(() => { cactus.classList.add("drowned"); told.classList.remove("no"); void told.offsetWidth; told.classList.add("no") }, 700); setTimeout(() => { can.classList.remove("pours"); cactus.classList.remove("drowned") }, 2100)
    }
    can.addEventListener("click", pour)

    // ---- a day with Potsy: three taps, and the seconds they really took
    const rows = all("[data-row]"), told2 = one("[data-said]"), ask = told2.textContent!, check = one("[data-check]"), pot = document.querySelector(".little")!, again = one("[data-again]")
    let began = 0
    function count(): void {
      const left = rows.filter((r) => !r.dataset.is).length
      check.textContent = said.app.toCheck[left]!; pot.setAttribute("data-step", String(3 - left)); again.hidden = left > 0
      say(told2, left ? ask : said.said[clamp(Math.round((performance.now() - began) / 1000), 1, 60) - 1]!)
    }
    function put(r: HTMLElement, is: "" | "watered" | "moist"): void {
      r.dataset.is = is; if (!is) delete r.dataset.is
      one("[data-says]", r).textContent = is === "watered" ? said.app.now : is === "moist" ? said.app.moist : r.dataset.state!
      for (const b of all("[data-did]", r)) b.hidden = !!is
      one("[data-undo]", r).hidden = !is; r.classList.toggle("drinks", is === "watered")
    }
    for (const r of rows) {
      for (const b of all("[data-did]", r)) b.addEventListener("click", () => { began ||= performance.now(); put(r, b.dataset.did as "watered"); count(); one("[data-undo]", r).focus({ preventScroll: true }) })
      one("[data-undo]", r).addEventListener("click", () => { put(r, ""); count(); one("[data-did=watered]", r).focus({ preventScroll: true }) })
    }
    again.addEventListener("click", () => { began = 0; for (const r of rows) put(r, ""); count() })

    // ---- the one you lost: its name stays in this page
    const own = one(".own"), field = one<HTMLInputElement>("#yours input"), next = one("[data-next]"), answer = one("[data-answer]"), into = one("[data-with]")
    function name(): void {
      const it = field.value.trim()
      one(".stone b", own).textContent = it || said.field; own.classList.toggle("named", !!it)
      next.textContent = said.next.replace("{name}", () => it || said.it); one(".tag").textContent = it || said.tag; into.textContent = it ? said.with.replace("{name}", () => it) : said.one
    }
    field.addEventListener("input", name)
    for (const b of all("[data-cause]")) b.addEventListener("click", () => {
      for (const o of all("[data-cause]")) o.setAttribute("aria-pressed", String(o === b))
      one(".stone span", own).textContent = b.textContent; say(answer, b.dataset.cause!); own.classList.add("back"); next.hidden = false
    })
    next.addEventListener("click", name)

    // ---- the command for Cloudflare
    for (const b of all("[data-copy]")) { const word = b.textContent!; b.addEventListener("click", () => { void navigator.clipboard.writeText(b.previousElementSibling!.textContent!).then(() => { b.textContent = b.dataset.copy!; setTimeout(() => { b.textContent = word }, 2000) }) }) }

    // ---- the pots look at what you are doing
    const eyes = [...document.querySelectorAll<SVGElement>(".eyes")]
    if (!calm.matches) { let wait = false; addEventListener("pointermove", (e) => { if (wait) return; wait = true; requestAnimationFrame(() => { wait = false; for (const g of eyes) { const r = g.getBoundingClientRect(); if (!r.width || r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue; const dx = e.clientX - (r.left + r.right) / 2, dy = e.clientY - (r.top + r.bottom) / 2, far = Math.max(1, Math.hypot(dx, dy)), k = Math.min(1, far / 200) * 5; g.style.transform = `translate(${dx / far * k}px, ${dy / far * k}px)` } }) }, { passive: true }) }
    draw()
  })
}
