const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
export const bytes = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0))

/** A browser that can really open the messages it gets. */
export async function browser(name: string) {
  const pair = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair
  const pub = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer), auth = crypto.getRandomValues(new Uint8Array(16))
  const hkdf = async (salt: Uint8Array, key: Uint8Array, info: Uint8Array, length: number) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info } as never, await crypto.subtle.importKey("raw", key, "HKDF", false, ["deriveBits"]), length * 8))
  const text = (s: string) => new TextEncoder().encode(s)
  return {
    subscription: { endpoint: `https://push.example/${name}`, keys: { p256dh: b64(pub), auth: b64(auth) } },
    async open(r: Request): Promise<Record<string, any>> {
      const body = new Uint8Array(await r.arrayBuffer()), salt = body.slice(0, 16), theirs = body.slice(21, 21 + body[20]!), sealed = body.slice(21 + body[20]!)
      const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, { name: "ECDH", namedCurve: "P-256" }, false, []) } as never, pair.privateKey, 256))
      const key = await hkdf(auth, secret, new Uint8Array([...text("WebPush: info\0"), ...pub, ...theirs]), 32)
      const aes = await crypto.subtle.importKey("raw", await hkdf(salt, key, text("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"])
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(salt, key, text("Content-Encoding: nonce\0"), 12) }, aes, sealed))
      return JSON.parse(new TextDecoder().decode(plain.slice(0, plain.lastIndexOf(2)))) as Record<string, any>
    },
  }
}
