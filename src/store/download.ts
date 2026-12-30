// Everything there is, in one file for the person to keep: the same files as the nightly copy, which `npm run restore` puts back.
import { computed, ref, shallowRef } from "vue"
import { device } from "../device.ts"
import { bytes, path } from "./photos.ts"
import { portrait } from "./picture.ts"
import { ask } from "./open.ts"
import { api } from "./session.ts"
import { exchange } from "./sync.ts"

const done = ref(0), of = ref(0)
/** "12 / 80", in photos. */
export const progress = computed(() => (of.value ? `${done.value} / ${of.value}` : "…"))
/** Ready, for a phone that hands over a file only while a finger asks for it. */
export const packed = shallowRef<File>()

/** From this phone, else from the server, and then not kept here: it would fill the phone. */
async function photo(id: string, small: boolean): Promise<Uint8Array | undefined> {
  const here = await bytes(id, small).catch(() => undefined)
  return here ? new Uint8Array(await here.arrayBuffer()) : from(path(id, small))
}
/** What is gone meanwhile stays out, anything else stops it all. */
async function from(url: string): Promise<Uint8Array | undefined> {
  const r = await ask(url)
  if (r.status === 404) return
  if (!r.ok) throw new Error("other")
  return new Uint8Array(await r.arrayBuffer().catch(() => { throw new Error("offline") }))
}

export async function download(): Promise<void> {
  packed.value = undefined; done.value = of.value = 0
  // what was done a moment ago belongs in it
  await exchange()
  const { files, parts: months, photos, people } = await api<{ files: Record<string, string>; parts: string[]; photos: string[]; people: string[] }>("GET", "copy"), { strToU8, Zip, ZipPassThrough } = await import("fflate")
  of.value = photos.length
  const parts: BlobPart[] = [], zip = new Zip((e, part) => { if (e) throw e; parts.push(part as Uint8Array<ArrayBuffer>) })
  // photos do not get smaller in a zip: they only lie in it
  const put = (name: string, data: Uint8Array) => { const f = new ZipPassThrough(name); zip.add(f); f.push(data, true) }
  for (const [name, text] of Object.entries(files)) put(name, strToU8(text))
  for (const name of months) { const text = await from(`/api/copy/${/([\d-]+)\.json$/.exec(name)![1]!}`); if (text) put(name, text) }
  for (const id of people) { const face = await from(portrait(id)); if (face) put(`people/${id}.jpg`, face) }
  for (const id of photos) {
    const [small, full] = await Promise.all([photo(id, true), photo(id, false)])
    if (small && full) { put(`photos/${id}.small.jpg`, small); put(`photos/${id}.jpg`, full) }
    done.value++
  }
  zip.end()
  const day = new Date().toLocaleDateString("sv"), file = new File(parts, `potsy-${day}.zip`, { type: "application/zip" })
  if (device === "iphone" && navigator.canShare?.({ files: [file] })) packed.value = file
  else save(file)
}
function save(file: File): void {
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement("a"), { href: url, download: file.name }).click()
  setTimeout(() => { URL.revokeObjectURL(url) }, 60_000)
}
/** Closed without choosing where, it can be asked for again. */
export async function saveFile(): Promise<void> {
  const file = packed.value!
  await navigator.share({ files: [file] }).catch((e: Error) => { if (e.name !== "AbortError") save(file) })
}
