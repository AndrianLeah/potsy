import { ref } from "vue"
import { device, deviceName } from "../device.ts"
import { note } from "./trial.ts"
import { api, refresh } from "./session.ts"

const KEPT = "finger"
/** The key this phone made when the fingerprint was switched on; empty when it is off. */
export const finger = ref(localStorage.getItem(KEPT) ?? "")
function keep(id: string): void {
  finger.value = id
  if (id) localStorage.setItem(KEPT, id)
  else localStorage.removeItem(KEPT)
}

/** Whether this is an Android phone that can recognise its owner. */
export async function canUseFinger(): Promise<boolean> {
  return device === "android" && "PublicKeyCredential" in window && "parseCreationOptionsFromJSON" in PublicKeyCredential
    && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false)
}

/** Switches it on. False when the person refused or the phone could not. */
export async function addPasskey(): Promise<boolean> {
  try {
    const publicKey = PublicKeyCredential.parseCreationOptionsFromJSON(await api<PublicKeyCredentialCreationOptionsJSON>("POST", "passkey/new", {}))
    const made = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential
    keep((await api<{ id: string }>("POST", "passkey/save", { answer: made.toJSON(), device: deviceName })).id)
    note("finger", "on")
    return true
  } catch { return false }
}
export async function removePasskey(): Promise<void> {
  await api("POST", "passkey/remove", { id: finger.value })
  keep("")
}

/** Signs in. Fails with "finger" when it was refused, or with the server's own reason. */
export async function enterWithPasskey(): Promise<void> {
  const publicKey = PublicKeyCredential.parseRequestOptionsFromJSON(await api<PublicKeyCredentialRequestOptionsJSON>("POST", "passkey/ask", {}))
  const given = (await navigator.credentials.get({ publicKey }).catch(() => { throw new Error("finger") })) as PublicKeyCredential
  await api("POST", "passkey/enter", { answer: given.toJSON(), device: deviceName })
  await refresh()
}
