import { afterEach, describe, expect, test } from "bun:test";
import {
  MIN_SERVICE_KEY_LENGTH,
  getClientIpHeader,
  getDatabaseUrl,
  getOptionalServiceKey,
  getRequiredEnv,
  getRequiredPort,
  isProduction,
  parseHttpUrl,
} from "../../src/server/env.ts";

const TRACKED_VARS = [
  "NODE_ENV",
  "TEST_REQUIRED_VAR",
  "PORT",
  "DATABASE_URL",
  "CLIENT_IP_HEADER",
  "TEST_SERVICE_KEY",
] as const;

const originalEnv = new Map<string, string | undefined>(
  TRACKED_VARS.map((key) => [key, process.env[key]]),
);

afterEach(() => {
  for (const key of TRACKED_VARS) {
    const previous = originalEnv.get(key);
    if (previous === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = previous;
    }
  }
});

describe("env", () => {
  test("isProduction distingue producción del resto de entornos", () => {
    process.env.NODE_ENV = "production";
    expect(isProduction()).toBe(true);

    process.env.NODE_ENV = "test";
    expect(isProduction()).toBe(false);
  });

  test("getRequiredEnv exige valor no vacío y recorta espacios", () => {
    process.env.TEST_REQUIRED_VAR = "  valor  ";
    expect(getRequiredEnv("TEST_REQUIRED_VAR")).toBe("valor");

    delete process.env.TEST_REQUIRED_VAR;
    expect(() => getRequiredEnv("TEST_REQUIRED_VAR")).toThrow(
      "Falta la variable de entorno TEST_REQUIRED_VAR.",
    );

    process.env.TEST_REQUIRED_VAR = "   ";
    expect(() => getRequiredEnv("TEST_REQUIRED_VAR")).toThrow(
      "Falta la variable de entorno TEST_REQUIRED_VAR.",
    );
  });

  test("getRequiredPort valida obligatoriedad y rango entero 1024-49151", () => {
    delete process.env.PORT;
    expect(() => getRequiredPort()).toThrow(
      "Falta la variable de entorno PORT.",
    );

    process.env.PORT = "1023";
    expect(() => getRequiredPort()).toThrow("PORT inválido: 1023.");

    process.env.PORT = "1024";
    expect(getRequiredPort()).toBe(1024);

    process.env.PORT = "49151";
    expect(getRequiredPort()).toBe(49151);

    process.env.PORT = "49152";
    expect(() => getRequiredPort()).toThrow("PORT inválido: 49152.");

    process.env.PORT = "3000.5";
    expect(() => getRequiredPort()).toThrow("PORT inválido: 3000.5.");

    process.env.PORT = "abc";
    expect(() => getRequiredPort()).toThrow("PORT inválido: abc.");
  });

  test("getDatabaseUrl acepta postgres/postgresql y no filtra la contraseña en errores", () => {
    process.env.DATABASE_URL = "postgres://user:pass@localhost:5432/app";
    expect(getDatabaseUrl()).toBe("postgres://user:pass@localhost:5432/app");

    process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/app";
    expect(getDatabaseUrl()).toBe("postgresql://user:pass@localhost:5432/app");

    delete process.env.DATABASE_URL;
    expect(() => getDatabaseUrl()).toThrow(
      "Falta la variable de entorno DATABASE_URL.",
    );

    process.env.DATABASE_URL = "not-a-url-with-super-secret-password";
    expect(() => getDatabaseUrl()).toThrow(
      "DATABASE_URL inválida. Debe ser una URL de PostgreSQL.",
    );

    process.env.DATABASE_URL = "mysql://user:super-secret-password@localhost/db";
    let message = "";
    try {
      getDatabaseUrl();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("Protocolo no soportado en DATABASE_URL: mysql:.");
    expect(message).not.toContain("super-secret-password");
  });

  test("parseHttpUrl solo admite http/https y quita barras finales", () => {
    expect(parseHttpUrl("https://app.example.test///", "APP_URL")).toBe(
      "https://app.example.test",
    );
    expect(parseHttpUrl("http://localhost:3000/", "APP_URL")).toBe(
      "http://localhost:3000",
    );
    expect(() => parseHttpUrl("/relativa", "APP_URL")).toThrow(
      "APP_URL inválida: /relativa. Debe ser una URL absoluta.",
    );
    expect(() => parseHttpUrl("ftp://app.example.test", "APP_URL")).toThrow(
      "Protocolo no soportado en APP_URL: ftp:.",
    );
  });

  test("getClientIpHeader es obligatoria solo en producción", () => {
    delete process.env.CLIENT_IP_HEADER;
    process.env.NODE_ENV = "test";
    expect(getClientIpHeader()).toBeNull();

    process.env.NODE_ENV = "production";
    expect(() => getClientIpHeader()).toThrow(
      "Falta la variable de entorno CLIENT_IP_HEADER.",
    );

    process.env.CLIENT_IP_HEADER = "  cf-connecting-ip  ";
    expect(getClientIpHeader()).toBe("cf-connecting-ip");
  });

  test("getOptionalServiceKey permite ausencia y exige 32 caracteres sin filtrar la clave", () => {
    expect(MIN_SERVICE_KEY_LENGTH).toBe(32);

    delete process.env.TEST_SERVICE_KEY;
    expect(getOptionalServiceKey("TEST_SERVICE_KEY")).toBeNull();

    const shortKey = "k".repeat(31);
    process.env.TEST_SERVICE_KEY = shortKey;
    let message = "";
    try {
      getOptionalServiceKey("TEST_SERVICE_KEY");
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe("TEST_SERVICE_KEY debe tener al menos 32 caracteres.");
    expect(message).not.toContain(shortKey);

    const validKey = "k".repeat(32);
    process.env.TEST_SERVICE_KEY = `  ${validKey}  `;
    expect(getOptionalServiceKey("TEST_SERVICE_KEY")).toBe(validKey);
  });
});
