// Listens to what the server asks of its databases, in every test: a statement on what belongs to a family has to say which one.
/** The tables that belong to families: the home itself, and every one with a `home`. Asked of the databases, so that a new one is guarded by itself. */
const TABLES = new Set<string>()
export async function learn(...all: D1Database[]): Promise<void> {
  for (const db of all) for (const { name } of (await db.prepare("SELECT t.name FROM sqlite_master t WHERE t.type = 'table' AND (t.name = 'home' OR EXISTS (SELECT 1 FROM pragma_table_info(t.name) WHERE name = 'home'))").all<{ name: string }>()).results) TABLES.add(name)
}

/** What `every` of server/families.ts leaves in a part that rightly looks at all families: the reason. */
const EVERY = /\/\* every family: \S.{9,} \*\//

/** The parts of a statement that have tables of their own: what stands in brackets is a part by itself. */
function parts(sql: string): string[] {
  const out: string[] = [], open: string[] = [""]
  for (const c of sql.replaceAll(/'(?:[^']|'')*'/g, "''")) {
    if (c === "(") open.push("")
    else if (c === ")" && open.length > 1) { const inner = open.pop()!; if (/\b(SELECT|FROM)\b/.test(inner)) { out.push(inner); open[open.length - 1] += "()" } else open[open.length - 1] += `(${inner})` }
    else open[open.length - 1] += c
  }
  return [...out, ...open].flatMap((p) => p.split(/\bUNION(?: ALL)?\b/)).map((p) => p.replaceAll(/\s+/g, " ").trim())
}
/** What a statement asks of a family's table without saying of which family. */
export function unsaid(sql: string): string[] {
  return parts(sql).flatMap((part) => {
    // rows that are written: the family is one of their columns
    const into = /\bINTO (\w+) \(([^)]*)\)/.exec(part), said = into && TABLES.has(into[1]!) && !(into[1] === "home" ? /\bid\b/ : /\bhome\b/).test(into[2]!) ? [part] : []
    const read = [...part.matchAll(/\b(?:FROM|JOIN|UPDATE) (\w+)(?: (?:AS )?(?!SET\b|WHERE\b|JOIN\b|LEFT\b|ON\b|ORDER\b|GROUP\b|LIMIT\b)(\w+))?/g)].filter(([, table]) => TABLES.has(table!))
    return [...said, ...read.flatMap(([, table, as]) => {
      const column = table === "home" ? "id" : "home", name = as ?? table!
      // by its own name; or bare, where no other table could be meant
      return new RegExp(`\\b${name}\\.${column} (?:=|IN)|(?:=) ${name}\\.${column}\\b${read.length === 1 ? `|(?<![.\\w])${column} (?:=|IN)` : ""}`).test(part) ? [] : [part]
    })]
  }).filter((part) => !EVERY.test(part))
}

/** Hears every statement that comes from `server/`, on both databases. */
export function listen(db: D1Database, hear: (sql: string) => void): () => void {
  const kind = Object.getPrototypeOf(db) as D1Database, prepare = kind.prepare
  kind.prepare = function (this: D1Database, sql: string) {
    const from = new Error().stack?.split("\n").slice(2).find((line) => !/node_modules|cloudflare:/.test(line)) ?? ""
    if (/[\\/]server[\\/][\w-]+\.ts/.test(from) && !/[\\/]tests[\\/]/.test(from)) hear(sql)
    return prepare.call(this, sql)
  }
  return () => { kind.prepare = prepare }
}
