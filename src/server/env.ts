export const MIN_SERVICE_KEY_LENGTH = 32;

const MIN_PORT = 1024;
const MAX_PORT = 49151;

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}.`);
  }
  return value;
}

export function getRequiredPort(): number {
  const raw = getRequiredEnv("PORT");
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < MIN_PORT || parsed > MAX_PORT) {
    throw new Error(
      `PORT inválido: ${raw}. Debe ser un entero entre ${MIN_PORT} y ${MAX_PORT}.`,
    );
  }
  return parsed;
}

export function getDatabaseUrl(): string {
  const raw = getRequiredEnv("DATABASE_URL");

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("DATABASE_URL inválida. Debe ser una URL de PostgreSQL.");
  }

  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(
      `Protocolo no soportado en DATABASE_URL: ${parsed.protocol}. Usa postgres:// o postgresql://.`,
    );
  }

  return raw;
}

export function parseHttpUrl(raw: string, name: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${name} inválida: ${raw}. Debe ser una URL absoluta.`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Protocolo no soportado en ${name}: ${parsed.protocol}. Usa http:// o https://.`,
    );
  }

  return raw.replace(/\/+$/, "");
}

export function getClientIpHeader(): string | null {
  const name = process.env.CLIENT_IP_HEADER?.trim();
  if (name) {
    return name;
  }
  if (isProduction()) {
    throw new Error("Falta la variable de entorno CLIENT_IP_HEADER.");
  }
  return null;
}

export function getOptionalServiceKey(name: string): string | null {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return null;
  }
  if (raw.length < MIN_SERVICE_KEY_LENGTH) {
    throw new Error(
      `${name} debe tener al menos ${MIN_SERVICE_KEY_LENGTH} caracteres.`,
    );
  }
  return raw;
}
