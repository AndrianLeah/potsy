import { shallowRef } from "vue"

const ua = navigator.userAgent
/** iPads present themselves as a Mac with a touch screen. */
export const device: "iphone" | "android" | "computer" = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iphone" : /Android/.test(ua) ? "android" : "computer"
export const deviceName = { iphone: "iPhone", android: "Android", computer: "Computer" }[device]
/** Opened from its icon, not in a browser tab. */
export const installed = matchMedia("(display-mode: standalone)").matches

interface InstallPrompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
/** Android gives the page its own install question to show at the right moment. */
export const installPrompt = shallowRef<InstallPrompt | null>(null)
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt.value = e as InstallPrompt })
