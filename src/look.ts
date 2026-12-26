// What this device shows and how, chosen by whoever holds it. public/look.js puts it on the page, before the app is there.
import { ref } from "vue"

const still = () => document.documentElement.hasAttribute("data-still")
const keep = (key: string, value: string) => { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); dispatchEvent(new Event("look")) }

/** Empty: as the device. */
export const look = ref(localStorage.getItem("look") ?? "")
export function setLook(to: string): void { look.value = to; keep("look", to) }

export const lively = ref(!still())
export function setLively(to: boolean): void { keep("moves", to ? "yes" : "no"); lively.value = !still() }
