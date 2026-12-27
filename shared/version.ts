// Which version of Potsy this is, and whether another is newer.

/** Potsy's website: it knows the newest version, and says how to update. */
export const SITE = "https://andrianleah.github.io/potsy/"

export const isVersion = (v: unknown): v is string => typeof v === "string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)
/** Whether the first is newer than the second. */
export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]], i = x.findIndex((n, i) => n !== y[i])
  return i >= 0 && x[i]! > y[i]!
}
