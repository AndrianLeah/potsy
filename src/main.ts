import { createApp, watch } from "vue"
import App from "./App.vue"
import "./device.ts"
import { router } from "./router.ts"
import { watchReminders } from "./store/push.ts"
import { refresh, session } from "./store/session.ts"
import "./style.css"
import { loadWords } from "./words/index.ts"

void loadWords().then(() => {
  createApp(App).use(router).mount("#app")
  // The app opens with what it remembers; the server's answer may then move it.
  watch(() => session.me, (me) => { if (!me) void router.replace("/enter") })
  if (!location.pathname.startsWith("/i/") || session.me) void refresh()
  watch(() => session.me !== null, (isIn) => { if (isIn) watchReminders() }, { immediate: true })
})

if (import.meta.env.PROD) void navigator.serviceWorker?.register("/sw.js")
