// Verschlüsselte Kursdatei („Studienkurse“): Die Kurse liegen öffentlich in der
// App, lassen sich aber nur mit dem Passwort lesen.
//
// Verfahren (nur eingebaute Web-Crypto, läuft gleich im Browser und in Node):
// Text → gzip → AES-256-GCM. Der Schlüssel entsteht aus dem Passwort mit
// PBKDF2-SHA-256 (viele Durchläufe, zufälliges Salz). GCM erkennt dabei jedes
// falsche Passwort und jede veränderte Datei.
//
// Aufbau der Datei: "TPK1" | Durchläufe (4 Byte) | Salz (16) | IV (12) | Geheimtext

const MAGIC = [0x54, 0x50, 0x4b, 0x31] // "TPK1"
const SALT_BYTES = 16
const IV_BYTES = 12
const HEADER_BYTES = MAGIC.length + 4 + SALT_BYTES + IV_BYTES
/** Durchläufe für PBKDF2 (Empfehlung für SHA-256: 600 000) */
export const DEFAULT_ITERATIONS = 600_000

export class VaultError extends Error {
  /** 'password': Passwort falsch (oder Datei verändert); 'format': keine Kursdatei */
  readonly reason: 'password' | 'format'
  constructor(reason: 'password' | 'format', message: string) {
    super(message)
    this.reason = reason
  }
}

/**
 * Passwort vereinheitlichen, damit es sich auf dem Handy bequem eintippen lässt:
 * Groß/Klein, Leerzeichen und Bindestriche spielen keine Rolle.
 */
export function normalizePassword(password: string): string {
  return password.normalize('NFC').toLowerCase().replace(/[\s\-_.]+/g, '')
}

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizePassword(password)), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function pipe(data: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
  const output = new Blob([data]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(output).arrayBuffer())
}

/** Text verschlüsseln (für das Werkzeug in kurse/werkzeuge) */
export async function sealText(text: string, password: string, iterations = DEFAULT_ITERATIONS): Promise<Uint8Array<ArrayBuffer>> {
  if (normalizePassword(password).length < 8) throw new Error('Das Passwort ist zu kurz.')
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const key = await deriveKey(password, salt, iterations)
  const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed))

  const out = new Uint8Array(HEADER_BYTES + cipher.length)
  out.set(MAGIC, 0)
  new DataView(out.buffer).setUint32(MAGIC.length, iterations)
  out.set(salt, MAGIC.length + 4)
  out.set(iv, MAGIC.length + 4 + SALT_BYTES)
  out.set(cipher, HEADER_BYTES)
  return out
}

/** Ist das eine verschlüsselte Kursdatei (ohne sie zu öffnen)? */
export function isSealed(bytes: Uint8Array): boolean {
  return bytes.length > HEADER_BYTES && MAGIC.every((value, i) => bytes[i] === value)
}

/** Text entschlüsseln; wirft VaultError bei falschem Passwort oder fremder Datei */
export async function openText(bytes: Uint8Array<ArrayBuffer>, password: string): Promise<string> {
  if (!isSealed(bytes)) throw new VaultError('format', 'Die Datei ist keine verschlüsselte Kursdatei.')
  const iterations = new DataView(bytes.buffer, bytes.byteOffset).getUint32(MAGIC.length)
  const salt = bytes.slice(MAGIC.length + 4, MAGIC.length + 4 + SALT_BYTES)
  const iv = bytes.slice(MAGIC.length + 4 + SALT_BYTES, HEADER_BYTES)
  const key = await deriveKey(password, salt, iterations)
  let packed: Uint8Array<ArrayBuffer>
  try {
    packed = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, bytes.slice(HEADER_BYTES)))
  } catch {
    throw new VaultError('password', 'Das Passwort stimmt nicht.')
  }
  return new TextDecoder().decode(await pipe(packed, new DecompressionStream('gzip')))
}

/** Kurzer Fingerabdruck der Datei (SHA-256, hex): zeigt der App, dass es eine neue Version gibt */
export async function fingerprint(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')
}
