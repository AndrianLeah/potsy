// Who is on the way in and on which devices everyone is: asked when a screen shows it, and never kept on the phone.
import { ref } from "vue"
import type { Family } from "../../shared/types.ts"
import { api } from "./session.ts"

export const family = ref<Family>({ invites: [], accounts: [], devices: [] })
export async function lookAtFamily(): Promise<void> { family.value = await api<Family>("GET", "family") }
/** Takes one of them out, and shows who is left. */
export async function takeOut(what: "invite" | "device" | "member", id: string): Promise<void> {
  await api("DELETE", what, { id })
  await lookAtFamily()
}
