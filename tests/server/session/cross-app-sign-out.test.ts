import { describe, expect, test } from "bun:test";
import {
  DEFAULT_LOGOUT_TIMEOUT_MS,
  INTERNAL_LOGOUT_PATH,
  LOGOUT_SERVICE_KEY_HEADER,
  readInternalLogout,
  sendInternalLogout,
} from "../../../src/server/session/cross-app-sign-out.ts";

const TEST_KEY = "clave-secreta-de-prueba-de-mas-de-32-caracteres";

async function findFreePort(): Promise<number> {
  const probe = Bun.serve({
    port: 0,
    fetch: () => new Response("ok"),
  });
  const port = probe.port;
  await probe.stop(true);
  if (port === undefined) {
    throw new Error("No se pudo reservar un puerto libre.");
  }
  return port;
}

describe("sendInternalLogout", () => {
  test("expone constantes esperadas", () => {
    expect(INTERNAL_LOGOUT_PATH).toBe("/api/internal/auth/logout");
    expect(LOGOUT_SERVICE_KEY_HEADER).toBe("x-logout-service-key");
    expect(DEFAULT_LOGOUT_TIMEOUT_MS).toBe(1_000);
  });

  test("envía POST con la cabecera y el cuerpo esperados", async () => {
    const received: {
      method: string;
      path: string;
      header: string | null;
      body: unknown;
    }[] = [];

    const server = Bun.serve({
      port: 0,
      fetch: async (req) => {
        received.push({
          method: req.method,
          path: new URL(req.url).pathname,
          header: req.headers.get(LOGOUT_SERVICE_KEY_HEADER),
          body: await req.json(),
        });
        return new Response(null, { status: 204 });
      },
    });

    try {
      const result = await sendInternalLogout({
        url: `${server.url.origin}${INTERNAL_LOGOUT_PATH}`,
        serviceKey: TEST_KEY,
        userId: "user-123",
      });

      expect(result).toEqual({ ok: true });
      expect(received).toEqual([
        {
          method: "POST",
          path: INTERNAL_LOGOUT_PATH,
          header: TEST_KEY,
          body: { userId: "user-123" },
        },
      ]);
    } finally {
      await server.stop(true);
    }
  });

  test("no reintenta cuando la app responde 401", async () => {
    let requests = 0;
    const server = Bun.serve({
      port: 0,
      fetch: () => {
        requests++;
        return new Response("unauthorized", { status: 401 });
      },
    });

    try {
      const result = await sendInternalLogout({
        url: `${server.url.origin}${INTERNAL_LOGOUT_PATH}`,
        serviceKey: TEST_KEY,
        userId: "user-123",
      });

      expect(result).toEqual({ ok: false, reason: "http_401" });
      expect(requests).toBe(1);
    } finally {
      await server.stop(true);
    }
  });

  test("no sigue redirecciones para no reenviar la clave", async () => {
    let redirectTargetRequests = 0;
    const target = Bun.serve({
      port: 0,
      fetch: () => {
        redirectTargetRequests++;
        return new Response("ok");
      },
    });

    const source = Bun.serve({
      port: 0,
      fetch: () =>
        new Response(null, {
          status: 302,
          headers: { location: `${target.url.origin}/trap` },
        }),
    });

    try {
      const result = await sendInternalLogout({
        url: `${source.url.origin}${INTERNAL_LOGOUT_PATH}`,
        serviceKey: TEST_KEY,
        userId: "user-123",
      });

      expect(result).toEqual({ ok: false, reason: "http_302" });
      expect(redirectTargetRequests).toBe(0);
    } finally {
      await source.stop(true);
      await target.stop(true);
    }
  });

  test("devuelve timeout con una sola petición cuando la app es lenta", async () => {
    let requests = 0;
    const server = Bun.serve({
      port: 0,
      fetch: async () => {
        requests++;
        await Bun.sleep(600);
        return new Response("ok");
      },
    });

    const started = performance.now();
    try {
      const result = await sendInternalLogout({
        url: `${server.url.origin}${INTERNAL_LOGOUT_PATH}`,
        serviceKey: TEST_KEY,
        userId: "user-123",
        timeoutMs: 250,
      });
      const elapsed = performance.now() - started;

      expect(result).toEqual({ ok: false, reason: "timeout" });
      expect(requests).toBe(1);
      expect(elapsed).toBeLessThan(550);
    } finally {
      await server.stop(true);
    }
  });

  test("devuelve connection sin lanzar cuando la app está apagada", async () => {
    const port = await findFreePort();
    const result = await sendInternalLogout({
      url: `http://127.0.0.1:${port}${INTERNAL_LOGOUT_PATH}`,
      serviceKey: TEST_KEY,
      userId: "user-123",
    });

    expect(result).toEqual({ ok: false, reason: "connection" });
  });

  test("reintenta una vez y entrega el aviso tras un corte breve", async () => {
    const port = await findFreePort();
    const startedServers: ReturnType<typeof Bun.serve>[] = [];
    let received = false;

    const startTimer = setTimeout(() => {
      startedServers.push(
        Bun.serve({
          port,
          fetch: () => {
            received = true;
            return new Response(null, { status: 204 });
          },
        }),
      );
    }, 80);

    try {
      const result = await sendInternalLogout({
        url: `http://127.0.0.1:${port}${INTERNAL_LOGOUT_PATH}`,
        serviceKey: TEST_KEY,
        userId: "user-123",
      });

      expect(result).toEqual({ ok: true });
      expect(received).toBe(true);
    } finally {
      clearTimeout(startTimer);
      for (const server of startedServers) {
        await server.stop(true);
      }
    }
  });
});

describe("readInternalLogout", () => {
  test("acepta clave correcta y userId de texto no vacío", () => {
    expect(
      readInternalLogout({
        expectedKey: TEST_KEY,
        receivedKey: TEST_KEY,
        body: { userId: "user-123" },
      }),
    ).toEqual({ status: "accepted", userId: "user-123" });
  });

  test("rechaza clave incorrecta, ausente o vacía en ambos lados", () => {
    expect(
      readInternalLogout({
        expectedKey: TEST_KEY,
        receivedKey: "otra-clave",
        body: { userId: "user-123" },
      }),
    ).toEqual({ status: "unauthorized" });

    expect(
      readInternalLogout({
        expectedKey: TEST_KEY,
        receivedKey: null,
        body: { userId: "user-123" },
      }),
    ).toEqual({ status: "unauthorized" });

    expect(
      readInternalLogout({
        expectedKey: "",
        receivedKey: "",
        body: { userId: "user-123" },
      }),
    ).toEqual({ status: "unauthorized" });
  });

  test("prioriza unauthorized cuando fallan clave y cuerpo", () => {
    expect(
      readInternalLogout({
        expectedKey: TEST_KEY,
        receivedKey: "mala",
        body: null,
      }),
    ).toEqual({ status: "unauthorized" });
  });

  test("rechaza cuerpos inválidos", () => {
    const invalidBodies: unknown[] = [
      null,
      undefined,
      "texto",
      {},
      { userId: "" },
      { userId: "   " },
      { userId: 42 },
    ];

    for (const body of invalidBodies) {
      expect(
        readInternalLogout({
          expectedKey: TEST_KEY,
          receivedKey: TEST_KEY,
          body,
        }),
      ).toEqual({ status: "invalid_body" });
    }
  });
});
