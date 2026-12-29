// The sources as the app shows them on a plant's page: which page speaks of which value, without what it says.
import { VALUES } from "../shared/basis.ts"

const SHOWN: readonly string[] = Object.values(VALUES).flat()
/** One line for each plant, family or type and each value: the pages, or "ours", in the order of the file. */
export function brief(tsv: string): string {
  const out = new Map<string, string[]>()
  for (const line of tsv.split(/\r?\n/).slice(1)) {
    const [name, value, , source] = line.split("\t")
    if (!source || !SHOWN.includes(value!)) continue
    const key = `${name}\t${value}`, all = out.get(key) ?? [], is = source.startsWith("ours") ? "ours" : source
    if (!all.includes(is)) all.push(is)
    out.set(key, all)
  }
  return [...out].map(([key, all]) => `${key}\t${all.join(" ")}`).join("\n")
}
