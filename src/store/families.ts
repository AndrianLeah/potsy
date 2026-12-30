// One's families, as the screens show them: which one is open, how the others are doing, and making one more.
import { computed, reactive } from "vue"
import { t } from "../words/index.ts"
import { waitsIn } from "./copies.ts"
import { home } from "./home.ts"
import { copies, open } from "./open.ts"
import { addFamily, api, type Me, refresh, session } from "./session.ts"
import { changeFamily, exchange } from "./sync.ts"

export const families = computed(() => session.families.filter((f) => !f.removed))
/** Those that an adult can still take back. */
export const binnedFamilies = computed(() => session.families.filter((f) => f.removed))
/** Signed in, but the last one is in the bin. */
export const none = computed(() => session.me !== null && !families.value.length)
/** With only one, no screen speaks of families. */
export const many = computed(() => families.value.length > 1)
const named = (name: string | null | undefined): string => name ?? t.tabs.home
/** The name of the open one: the home on this phone hears of a new one before the list does. */
export const openName = computed(() => named(home.value?.name ?? families.value.find((f) => f.id === open)?.name))
export const nameOf = (family: { id: string; name: string | null }): string => (family.id === open ? openName.value : named(family.name))

/** How one that is not open is doing: how many plants wait today, or what this phone knows without a network. */
export type State = number | "asked" | "waits" | "kept" | "never"
export const states = reactive(new Map<string, State>())
async function stateOf(family: string): Promise<State> {
  try { return (await api<{ due: number }>("GET", "due", undefined, family)).due } catch {
    return !copies().includes(family) ? "never" : (await waitsIn(family)) ? "waits" : "kept"
  }
}
export async function lookAtOthers(): Promise<void> {
  void refresh()
  await Promise.all(families.value.filter((f) => f.id !== open).map(async ({ id }) => { if (!states.has(id)) states.set(id, "asked"); states.set(id, await stateOf(id)) }))
}

/** Opens one that the list on this phone may not have yet. */
export async function openNew(id: string, name: string | null, role?: Me["role"]): Promise<void> { addFamily(id, name, role); await changeFamily(id) }
/** Opens the one a message speaks of. If this phone does not know it, only the server can say whether it is theirs: they may have joined on another phone, or left it since. Nor does one that was never open here open without the server: it would be empty. */
export async function openTold(id: string): Promise<void> {
  const theirs = () => families.value.some((f) => f.id === id), here = theirs() && copies().includes(id)
  if (!here && !(await refresh())) throw new Error("offline")
  if (!theirs()) throw new Error("not-in-family")
  await changeFamily(id)
}
/** One more, with these people of the open one, and opens it. `id` stays the same when it is tried again. `first`: the name of the open one, which had none while it was alone. */
export async function makeFamily(id: string, name: string, people: string[], first?: string): Promise<void> {
  await api("POST", "family", { id, name, people, ...(first !== undefined && { first }) })
  await openNew(id, name.trim(), "adult")
}

/** Another one of theirs opens then, or the screen for who has none. What was done here goes first: it is for those who stay. */
async function out(how: () => Promise<unknown>): Promise<void> { await exchange(); await how(); await refresh() }
export const leaveFamily = () => out(() => api("POST", "leave-family", {}))
export const removeFamily = () => out(() => api("DELETE", "family"))
export async function putBack(family: string): Promise<void> { await api("POST", "family/back", { id: family }); await refresh() }
export async function renameFamily(name: string): Promise<void> { await api("PUT", "family", { name }) }
