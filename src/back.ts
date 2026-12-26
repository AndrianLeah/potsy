import type { Router } from "vue-router"

/** To the screen before, or to `parent` when the app was opened right here. Apart from the router, which needs every screen first. */
export function goBack(router: Router, parent: string): void {
  if ((history.state as { back?: string } | null)?.back) router.back()
  else void router.replace(parent)
}
