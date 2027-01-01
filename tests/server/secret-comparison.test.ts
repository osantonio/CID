import { describe, expect, test } from "bun:test";
import { matchesSecret } from "../../src/server/secret-comparison.ts";

describe("matchesSecret", () => {
  test("devuelve true cuando ambos secretos son iguales", () => {
    expect(matchesSecret("clave-de-prueba", "clave-de-prueba")).toBe(true);
  });

  test("devuelve false cuando los secretos son distintos", () => {
    expect(matchesSecret("clave-de-prueba", "otra-clave-real")).toBe(false);
  });

  test("devuelve false cuando tienen distinta longitud", () => {
    expect(matchesSecret("clave-corta", "clave-mucho-mas-larga")).toBe(false);
  });

  test("devuelve false cuando solo uno está vacío", () => {
    expect(matchesSecret("clave-de-prueba", "")).toBe(false);
    expect(matchesSecret("", "clave-de-prueba")).toBe(false);
  });
});
