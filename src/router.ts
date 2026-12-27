import type { Component } from "vue"
import { createRouter, createWebHistory } from "vue-router"
import { device, installed } from "./device.ts"
import { calm } from "./effects.ts"
import Add from "./screens/Add.vue"
import Area from "./screens/Area.vue"
import Away from "./screens/Away.vue"
import Bin from "./screens/Bin.vue"
import Enter from "./screens/Enter.vue"
import Family from "./screens/Family.vue"
import Growth from "./screens/Growth.vue"
import Home from "./screens/Home.vue"
import Install from "./screens/Install.vue"
import Join from "./screens/Join.vue"
import Month from "./screens/Month.vue"
import Names from "./screens/Names.vue"
import NewHome from "./screens/NewHome.vue"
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
import Trouble from "./screens/Trouble.vue"
import Today from "./screens/Today.vue"
import Where from "./screens/Where.vue"
import Year from "./screens/Year.vue"
import { session } from "./store/session.ts"
import { wide } from "./wide.ts"

declare module "vue-router" {
  interface RouteMeta {
    /** The bar at the bottom is there, with this one lit. */
    tab?: "today" | "plants" | "home" | "add"
    /** Something is being written: on a phone without the bar. */
    form?: boolean
    /** On a computer this list stays at the left, and the page opens beside it. */
    list?: Component
    /** The row of the list this page belongs to, if it is not in its address. */
    row?: string
  }
}
const today = { tab: "today", list: Today } as const, plants = { tab: "plants" } as const, home = { tab: "home", list: Home } as const, adding = { tab: "add", list: Add } as const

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
    { path: "/shopping", component: Shopping, meta: { ...home, row: "/month" } },
    { path: "/away", component: Away, meta: home },
    { path: "/area", component: Area, meta: home },
    { path: "/family", component: Family, meta: home },
    { path: "/family/:id", component: Person, props: true, meta: home },
    { path: "/settings", component: Settings, meta: home },
    { path: "/sources", component: Sources, meta: { ...home, row: "/settings" } },
    { path: "/enter", component: Enter },
    { path: "/new", component: NewHome },
    { path: "/i/:token", component: Join },
    { path: "/install", component: Install },
    { path: "/:rest(.*)", redirect: "/" },
  ],
  // beside a list that stays, only the page changes
  scrollBehavior: (to, from, before) => (wide.value && to.meta.list && to.meta.list === from.meta.list ? false : before ?? { top: 0 }),
})

const open = new Set(["/enter", "/new"])
router.beforeEach((to) => {
  const outside = open.has(to.path) || to.path.startsWith("/i/")
  if (session.me) return outside || (to.path === "/install" && (installed || device === "computer")) ? "/" : true
  return outside ? true : "/enter"
})

/** Between a list and a plant's page, the photo grows from one place to the other. */
router.beforeResolve((to, from) => {
  const isPage = (r: typeof to) => r.matched[0]?.components?.default === Plant, opens = isPage(to)
  // the list and the page are both there
  if (wide.value && to.meta.list) return
  if (opens === isPage(from) || !(opens ? from : to).meta.tab || (opens ? from : to).meta.form || calm() || !document.startViewTransition) return
  const id = String((opens ? to : from).params.id), photo = () => document.querySelector<HTMLElement>(`[data-plant="${id}"]`), before = photo()
  if (!before) return
  return new Promise<void>((go) => {
    before.style.viewTransitionName = "photo"
    document.documentElement.classList.toggle("opens", opens)
    const there = new Promise<void>((done) => { const stop = router.afterEach(() => { stop(); setTimeout(done) }) })
    const change = document.startViewTransition(async () => {
      before.style.viewTransitionName = ""
      go(); await there
      const after = photo()
      if (after) after.style.viewTransitionName = "photo"
    })
    change.ready.catch(() => { /* the app went to the background: no animation, the page changes all the same */ })
    void change.finished.finally(() => { const p = photo(); if (p) p.style.viewTransitionName = "" })
  })
})
