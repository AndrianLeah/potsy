import { exports } from "cloudflare:workers"

export const HOST = "https://vasetto.test"

export function call(path: string, init: RequestInit = {}): Promise<Response> {
  return (exports as unknown as { default: Fetcher }).default.fetch(new Request(HOST + path, init))
}
