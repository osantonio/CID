import { describe, expect, test } from "bun:test";
import {
  DEFAULT_SESSION_CACHE_TTL_MS,
  hashCookieValue,
} from "../../../src/server/session/session-cache-key.ts";

describe("session-cache", () => {
  test("define un TTL por defecto de 300 000 ms", () => {
    expect(DEFAULT_SESSION_CACHE_TTL_MS).toBe(300_000);
  });

  test("hashCookieValue devuelve el SHA-256 en hexadecimal", () => {
    expect(hashCookieValue("hola")).toBe(
      "b221d9dbb083a7f33428d7c2a3c3198ae925614d70210e28716ccaa7cd4ddb79",
    );
  });
});
