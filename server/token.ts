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

/** Six digits, all equally likely. */
export function newPin(): string {
  const n = new Uint32Array(1)
  do crypto.getRandomValues(n); while (n[0]! >= 4_294_000_000)
  return String(n[0]! % 1_000_000).padStart(6, "0")
}

/** For the owner's PC, when every device is lost: gives a PIN to whoever has this name. */
export async function pinSql(name: string, pin: string, now: number): Promise<string> {
  const key = await hash(pin), member = `(SELECT id FROM member WHERE name = '${name.replaceAll("'", "''")}' COLLATE NOCASE AND removed = 0 ORDER BY role LIMIT 1)`
  return `DELETE FROM pin WHERE hash = '${key}' OR member = ${member};
INSERT INTO pin (hash, member, created, expires) SELECT '${key}', id, ${now}, ${now + 15 * MINUTE} FROM member WHERE id = ${member};`
}
