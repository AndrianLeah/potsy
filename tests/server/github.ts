// A small GitHub for the tests: one repository, with the part of its Git interface that the copy uses.
import { vi } from "vitest"

interface Commit { message: string; tree: string; parents: string[] }
const sha = async (kind: string, what: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(kind + what)))].map((b) => b.toString(16).padStart(2, "0")).join("")

export class GitHub {
  private = true
  /** The only key it opens to, and only to this repository. */
  constructor(readonly name = "someone/copies", readonly key = "a-key-for-the-copies") {}
  branch = "main"
  /** The newest commit; none in a repository just made. */
  head = ""
  /** What was asked, in order: "GET git/ref/heads/main". */
  asked: string[] = []
  /** Everything that was sent, as text. */
  sent = ""
  /** What happens instead of an answer, by the start of the request: a number is the status of a refusal. */
  trouble: Record<string, number | (() => Promise<void> | void)> = {}
  blobs = new Map<string, string>()
  trees = new Map<string, Record<string, string>>()
  commits = new Map<string, Commit>()

  /** The files of the newest commit. */
  get files(): Record<string, string> { return this.head ? this.trees.get(this.commits.get(this.head)!.tree)! : {} }
  text(path: string): string { return new TextDecoder().decode(this.bytes(path)) }
  bytes(path: string): Uint8Array { return Uint8Array.from(atob(this.blobs.get(this.files[path]!)!), (c) => c.charCodeAt(0)) }
  get messages(): string[] { const out: string[] = []; for (let c = this.head; c; c = this.commits.get(c)!.parents[0] ?? "") out.unshift(this.commits.get(c)!.message); return out }

  async blob(base64: string): Promise<string> { const id = await sha("blob", base64); this.blobs.set(id, base64); return id }
  async commit(message: string, files: Record<string, string>): Promise<void> {
    const tree = await this.tree(files), c = { message, tree, parents: this.head ? [this.head] : [] }, id = await sha("commit", JSON.stringify(c) + this.commits.size)
    this.commits.set(id, c); this.head = id
  }
  async tree(files: Record<string, string>): Promise<string> { const id = await sha("tree", JSON.stringify(Object.entries(files).sort())); this.trees.set(id, files); return id }

  /** Answers in place of the real one; `others` answers for the rest of the world. */
  play(others: (url: URL) => Response = () => { throw new Error("no test calls the real world") }): void {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (to, init) => {
      const url = new URL(to instanceof Request ? to.url : String(to))
      return url.hostname === "api.github.com" ? this.answer(url, init ?? {}) : others(url)
    })
  }
  private async answer(url: URL, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers), method = init.method ?? "GET", no = (status: number, message: string) => Response.json({ message }, { status })
    const path = url.pathname.replace(`/repos/${this.name}`, "").slice(1), line = `${method} ${path}`.trim()
    this.asked.push(line); this.sent += String(init.body ?? "")
    if (!headers.get("user-agent")) return no(403, "Request forbidden by administrative rules")
    if (headers.get("authorization") !== `Bearer ${this.key}`) return no(401, "Bad credentials")
    if (!url.pathname.startsWith(`/repos/${this.name}`)) return no(404, "Not Found")
    for (const [start, what] of Object.entries(this.trouble)) if (line.startsWith(start)) { if (typeof what === "number") return no(what, "trouble"); await what() }
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
    if (line === "GET") return Response.json({ private: this.private, default_branch: this.branch })
    if (line === "PUT contents/README.md") { await this.commit(String(body.message), { ...this.files, "README.md": await this.blob(String(body.content)) }); return Response.json({}, { status: 201 }) }
    if (!this.head) return no(409, "Git Repository is empty.")
    if (line === `GET git/ref/heads/${this.branch}`) return Response.json({ object: { sha: this.head } })
    const [, kind, id] = /^GET git\/(commits|trees)\/(\w+)$/.exec(line) ?? []
    if (kind === "commits") return Response.json({ sha: id, tree: { sha: this.commits.get(id!)!.tree } })
    if (kind === "trees" && url.searchParams.has("recursive")) return Response.json({ sha: id, tree: Object.keys(this.trees.get(id!)!).map((p) => ({ path: p, type: "blob" })) })
    if (kind === "trees") return Response.json({ sha: id, tree: [...new Set(Object.keys(this.trees.get(id!)!).map((p) => p.split("/")[0]!))].map((p) => ({ path: p })) })
    if (line === "POST git/blobs") return Response.json({ sha: await this.blob(String(body.content)) }, { status: 201 })
    if (line === "POST git/trees") {
      const files = { ...this.trees.get(String(body.base_tree)) }
      for (const f of body.tree as { path: string; mode: string; type: string; content?: string; sha?: string | null }[]) {
        if (f.sha === null) { if (!(f.path in files)) return no(422, "GitRPC::BadObjectState"); delete files[f.path]; continue }
        if (f.mode !== "100644" || f.type !== "blob" || (f.sha && !this.blobs.has(f.sha))) return no(422, "Invalid tree")
        files[f.path] = f.sha ?? (await this.blob(btoa(String.fromCharCode(...new TextEncoder().encode(f.content)))))
      }
      return Response.json({ sha: await this.tree(files) }, { status: 201 })
    }
    if (line === "POST git/commits") {
      const c = { message: String(body.message), tree: String(body.tree), parents: body.parents as string[] }, made = await sha("commit", JSON.stringify(c))
      this.commits.set(made, c)
      return Response.json({ sha: made }, { status: 201 })
    }
    if (line === `PATCH git/refs/heads/${this.branch}`) {
      const to = String(body.sha)
      if (!body.force && this.commits.get(to)!.parents[0] !== this.head) return no(422, "Update is not a fast forward")
      this.head = to
      return Response.json({})
    }
    return no(404, "Not Found")
  }
}
