import { shallowRef } from "vue"
import { createRouter, createWebHistory } from "vue-router"
import { device, installed } from "./device.ts"
import { calm } from "./effects.ts"
import Add from "./screens/Add.vue"
import Area from "./screens/Area.vue"
import Away from "./screens/Away.vue"
import Bin from "./screens/Bin.vue"
import Enter from "./screens/Enter.vue"
import Family from "./screens/Family.vue"
import FamilyForm from "./screens/FamilyForm.vue"
import Frame from "./screens/Frame.vue"
import Growth from "./screens/Growth.vue"
import Home from "./screens/Home.vue"
import Install from "./screens/Install.vue"
import Join from "./screens/Join.vue"
import Month from "./screens/Month.vue"
import Names from "./screens/Names.vue"
import NewFamily from "./screens/NewFamily.vue"
import NewHome from "./screens/NewHome.vue"
import NoFamily from "./screens/NoFamily.vue"
import Person from "./screens/Person.vue"
import Place from "./screens/Place.vue"
import PlaceForm from "./screens/PlaceForm.vue"
import Plant from "./screens/Plant.vue"
import PlantForm from "./screens/PlantForm.vue"
import Plants from "./screens/Plants.vue"
import Settings from "./screens/Settings.vue"
import Shopping from "./screens/Shopping.vue"
import Sources from "./screens/Sources.vue"
import Sow from "./screens/Sow.vue"
import Today from "./screens/Today.vue"
import Where from "./screens/Where.vue"
import Year from "./screens/Year.vue"
import { none } from "./store/families.ts"
import { session } from "./store/session.ts"
import { loadTrouble } from "./words/index.ts"

declare module "vue-router" {
  interface RouteMeta {
    /** The bar at the bottom is there, with this one lit. */
    tab?: "today" | "plants" | "home" | "add"
    /** Something is being written: on a phone without the bar. */
    form?: boolean
  }
}
const today = { tab: "today" } as const, plants = { tab: "plants" } as const, home = { tab: "home" } as const, adding = { tab: "add" } as const

/** What is wrong with a plant, and its words: as large as half of all the rest and seldom needed, so they come after the app stands. */
export const Trouble = () => Promise.all([import("./screens/Trouble.vue"), loadTrouble()]).then(([page]) => page)

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Today, meta: today },
    { path: "/today/:id", component: Plant, props: true, meta: today },
    { path: "/today/:id/help", component: Trouble, props: true, meta: today },
    { path: "/today/:id/year", component: Year, props: true, meta: today },
    { path: "/today/:id/photos", component: Growth, props: true, meta: today },
    { path: "/plants", component: Plants, meta: plants },
    { path: "/plant/:id", component: Plant, props: true, meta: plants },
    { path: "/plant/:id/help", component: Trouble, props: true, meta: plants },
    { path: "/plant/:id/year", component: Year, props: true, meta: plants },
    { path: "/plant/:id/photos", component: Growth, props: true, meta: plants },
    { path: "/plant/:id/edit", component: PlantForm, meta: { ...plants, form: true } },
    { path: "/bin", component: Bin, meta: plants },
    { path: "/add", component: Add, meta: adding },
    { path: "/add/names", component: Names, meta: { ...adding, form: true } },
    { path: "/add/where", component: Where, meta: { tab: "add", form: true } },
    { path: "/add/place", component: PlaceForm, meta: { tab: "add", form: true } },
    { path: "/home", component: Home, meta: home },
    { path: "/place/new", component: PlaceForm, meta: { ...home, form: true } },
    { path: "/place/:id", component: Place, props: true, meta: home },
    { path: "/place/:id/sow", component: Sow, props: true, meta: home },
    { path: "/place/:id/edit", component: PlaceForm, meta: { ...home, form: true } },
    { path: "/month", component: Month, meta: home },
    { path: "/shopping", component: Shopping, meta: home },
    { path: "/away", component: Away, meta: home },
    { path: "/area", component: Area, meta: home },
    { path: "/family", component: Family, meta: home },
    { path: "/family/new", component: NewFamily, meta: { ...home, form: true } },
    { path: "/family/edit", component: FamilyForm, meta: { ...home, form: true } },
    { path: "/family/:id", component: Person, props: true, meta: home },
    { path: "/family/:id/photo", component: Frame, props: true, meta: { ...home, form: true } },
    { path: "/settings", component: Settings, meta: home },
    { path: "/sources", component: Sources, meta: home },
    { path: "/enter", component: Enter },
    { path: "/new", component: NewHome },
    { path: "/i/:token", component: Join },
    { path: "/install", component: Install },
    { path: "/none", component: NoFamily },
    { path: "/:rest(.*)", redirect: "/" },
  ],
  // what is ticked is part of the address, and ticking it leaves the page where it is
  scrollBehavior: (to, from, before) => before ?? (to.path === from.path && Object.keys({ ...to.query, ...from.query }).every((k) => k === "on" || to.query[k] === from.query[k]) ? false : { top: 0 }),
})

/** Where to go on after signing in: to the invitation someone came with, or to the first screen. */
export const onward = (): string => { const { invite } = router.currentRoute.value.query; return typeof invite === "string" ? `/i/${encodeURIComponent(invite)}` : "/" }
const outside = new Set(["/enter", "/new"]), withNone = new Set(["/none", "/family/new"])
router.beforeEach((to) => {
  // an invitation is for whoever is in already too: into one more family
  if (to.path.startsWith("/i/")) return true
  if (none.value) return withNone.has(to.path) ? true : "/none"
  if (session.me) return to.path === "/none" || outside.has(to.path) || (to.path === "/install" && (installed || device === "computer")) ? "/" : true
  return outside.has(to.path) ? true : "/enter"
})

/** What is wrong could not be opened: on the page of the plant, why, until it can. */
export const shut = shallowRef<"offline" | "other">()
/** A part of the app that loads apart is gone once there is a new version: the same address then opens with that one. Only once: if that does not help, or there is no network to fetch it, one goes to the plant's page, which says so. */
router.onError((_, to) => {
  const tried = Number(sessionStorage.getItem("again") ?? 0), off = !navigator.onLine
  if (Date.now() - tried >= 60_000 && !(off && !navigator.serviceWorker?.controller)) { sessionStorage.setItem("again", String(Date.now())); location.assign(to.fullPath); return }
  if (!to.path.endsWith("/help")) return
  shut.value = off ? "offline" : "other"
  void router.replace(to.path.replace(/\/help$/, ""))
})
router.afterEach((to, _, failure) => { if (!failure && to.path.endsWith("/help")) shut.value = undefined })

/** Between a list and a plant's page, the photo grows from one place to the other. */
router.beforeResolve((to, from) => {
  const isPage = (r: typeof to) => r.matched[0]?.components?.default === Plant, opens = isPage(to)
  if (opens === isPage(from) || !(opens ? from : to).meta.tab || (opens ? from : to).meta.form || calm() || !document.startViewTransition) return
  const id = String((opens ? to : from).params.id), photo = () => document.querySelector<HTMLElement>(`[data-plant="${id}"]`), before = photo()
  if (!before) return
  // the mark sticks out of the photo, which is cut to its box while it moves: it goes along by itself
  const name = (e: HTMLElement | null, on: boolean) => { if (!e) return; e.style.viewTransitionName = on ? "photo" : ""; const mark = e.querySelector<SVGElement>(".mark"); if (mark) mark.style.viewTransitionName = on ? "mark" : "" }
  return new Promise<void>((go) => {
    name(before, true)
    const there = new Promise<void>((done) => { const stop = router.afterEach(() => { stop(); setTimeout(done) }) })
    const change = document.startViewTransition(async () => {
      name(before, false)
      go(); await there
      name(photo(), true)
    })
    change.ready.catch(() => { /* the app went to the background: no animation, the page changes all the same */ })
    void change.finished.finally(() => { name(photo(), false) })
  })
})
