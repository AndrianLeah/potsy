// A pretend phone with a fingerprint reader: it makes the same keys and signatures as a real one.
const text = new TextEncoder()
const join = (...parts: ArrayLike<number>[]) => Uint8Array.from(parts.flatMap((p) => Array.from(p)))
const sha = async (b: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.digest("SHA-256", b))
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
/** A signature's two numbers in the form phones send them. */
function der(raw: Uint8Array): Uint8Array {
  const number = (b: Uint8Array) => { let i = 0; while (i < 31 && b[i] === 0) i++; const n = b.slice(i); return n[0]! & 0x80 ? join([2, n.length + 1, 0], n) : join([2, n.length], n) }
  const both = join(number(raw.slice(0, 32)), number(raw.slice(32)))
  return join([0x30, both.length], both)
}

export interface Phone {
  id: string
  /** Answers "add this phone". */
  create(options: { challenge: string }, by?: Way): Promise<object>
  /** Answers "is it you?". */
  get(options: { challenge: string }, by?: Way): Promise<object>
}
/** How a phone, or someone pretending to be one, answers. */
interface Way { host?: string; /** Whether a finger or a face was checked. */ finger?: boolean }

export async function newPhone(): Promise<Phone> {
  const id = crypto.getRandomValues(new Uint8Array(16)); let count = 0
  const key = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair
  const raw = new Uint8Array((await crypto.subtle.exportKey("raw", key.publicKey)) as ArrayBuffer)
  const cose = join([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 32], raw.slice(1, 33), [0x22, 0x58, 32], raw.slice(33))
  const client = (type: string, challenge: string, host: string) => text.encode(JSON.stringify({ type, challenge, origin: `https://${host}`, crossOrigin: false }))
  const data = async (host: string, flags: number) => join(await sha(text.encode(host)), [flags], [0, 0, 0, ++count])
  const same = { id: b64(id), rawId: b64(id), type: "public-key", clientExtensionResults: {}, authenticatorAttachment: "platform" }
  return {
    id: b64(id),
    async create({ challenge }, { host = "vasetto.test", finger = true } = {}) {
      const auth = join(await data(host, finger ? 0x45 : 0x41), new Uint8Array(16), [0, id.length], id, cose)
      const attestation = join([0xa3, 0x63], text.encode("fmt"), [0x64], text.encode("none"), [0x67], text.encode("attStmt"), [0xa0, 0x68], text.encode("authData"), [0x58, auth.length], auth)
      return { ...same, response: { clientDataJSON: b64(client("webauthn.create", challenge, host)), attestationObject: b64(attestation), transports: ["internal"] } }
    },
    async get({ challenge }, { host = "vasetto.test", finger = true } = {}) {
      const auth = await data(host, finger ? 0x05 : 0x01), said = client("webauthn.get", challenge, host)
      const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key.privateKey, join(auth, await sha(said))))
      return { ...same, response: { clientDataJSON: b64(said), authenticatorData: b64(auth), signature: b64(der(signature)) } }
    },
  }
}
