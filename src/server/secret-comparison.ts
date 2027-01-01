import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compara dos secretos en tiempo constante sin depender de su longitud
 * ni lanzar errores cuando las longitudes difieren.
 */
export function matchesSecret(expected: string, received: string): boolean {
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const receivedDigest = createHash("sha256").update(received, "utf8").digest();
  return timingSafeEqual(expectedDigest, receivedDigest);
}
