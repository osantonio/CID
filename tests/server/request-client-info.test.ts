import { describe, expect, test } from "bun:test";
import {
  readClientContext,
  type ClientIpSource,
} from "../../src/server/request-client-info.ts";

function makeServer(address: string | null): ClientIpSource {
  return {
    requestIP: () => (address ? { address } : null),
  };
}

describe("readClientContext", () => {
  test("toma la última IP de la cabecera de proxy sin espacios", () => {
    const request = new Request("https://example.test", {
      headers: {
        "x-forwarded-for": "198.51.100.1, 203.0.113.5 ,  203.0.113.99  ",
        "user-agent": "TestBrowser/1.0",
      },
    });

    expect(
      readClientContext(request, makeServer("10.0.0.1"), "x-forwarded-for"),
    ).toEqual({
      ip: "203.0.113.99",
      userAgent: "TestBrowser/1.0",
    });
  });

  test("usa la IP directa cuando la cabecera falta o está vacía", () => {
    const missing = new Request("https://example.test");
    const blank = new Request("https://example.test", {
      headers: { "x-forwarded-for": "   ,   " },
    });

    expect(
      readClientContext(missing, makeServer("10.0.0.2"), "x-forwarded-for").ip,
    ).toBe("10.0.0.2");
    expect(
      readClientContext(blank, makeServer("10.0.0.3"), "x-forwarded-for").ip,
    ).toBe("10.0.0.3");
  });

  test("ignora la cabecera del cliente cuando no hay cabecera configurada", () => {
    const request = new Request("https://example.test", {
      headers: { "x-forwarded-for": "203.0.113.77" },
    });

    expect(readClientContext(request, makeServer("10.0.0.4"), null).ip).toBe(
      "10.0.0.4",
    );
  });

  test("devuelve null en ip y userAgent cuando faltan servidor y cabecera", () => {
    const request = new Request("https://example.test");

    expect(readClientContext(request, null, "x-forwarded-for")).toEqual({
      ip: null,
      userAgent: null,
    });
  });
});
