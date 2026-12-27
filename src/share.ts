/** Hands a text to another app, or copies it where a browser cannot: then it says so. */
export async function share(text: string): Promise<"shared" | "copied"> {
  if (navigator.share) { await navigator.share({ text }).catch(() => { /* changed their mind */ }); return "shared" }
  await navigator.clipboard.writeText(text)
  return "copied"
}
