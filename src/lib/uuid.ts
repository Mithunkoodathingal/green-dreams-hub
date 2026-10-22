/** Raised when the browser offers no cryptographically secure random source. */
export class SecureRandomUnavailableError extends Error {
  constructor() {
    super('This browser cannot create secure record IDs. Please use an up-to-date browser or open the app over HTTPS.');
    this.name = 'SecureRandomUnavailableError';
  }
}

type CryptoLike = { randomUUID?: () => string; getRandomValues?: <T extends ArrayBufferView>(a: T) => T } | null | undefined;

/**
 * RFC 4122 v4 UUID. Prefers crypto.randomUUID (only exposed in secure contexts),
 * falls back to crypto.getRandomValues (available over plain LAN HTTP).
 * Never falls back to Math.random — throws SecureRandomUnavailableError instead.
 */
export function newId(c: CryptoLike = (globalThis as { crypto?: CryptoLike }).crypto): string {
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  if (c && typeof c.getRandomValues === 'function') {
    const b = c.getRandomValues(new Uint8Array(16));
    b[6] = (b[6]! & 0x0f) | 0x40;
    b[8] = (b[8]! & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }
  throw new SecureRandomUnavailableError();
}
