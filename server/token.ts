export const MINUTE = 60_000, DAY = 24 * 60 * MINUTE, YEAR = 365 * DAY

/** 32 random bytes, safe in an address and in a cookie. */
export function newToken(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
}

/** SHA-256 in hex: the only form in which the database knows a token. */
export async function hash(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}
