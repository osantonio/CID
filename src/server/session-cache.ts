export const DEFAULT_SESSION_CACHE_TTL_MS = 300_000;

/**
 * Calcula el resumen SHA-256 en hexadecimal de una cookie de sesión para
 * indexarla en caché sin guardar el token en claro.
 */
export function hashCookieValue(cookieValue: string): string {
  return new Bun.CryptoHasher("sha256").update(cookieValue).digest("hex");
}
