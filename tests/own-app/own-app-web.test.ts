import { afterEach, describe, expect, test } from "bun:test";
import {
  fetchSession,
  signOut,
  type SessionState,
} from "../../src/own-app/web/session-api.ts";
import { watchSessionOnFocus } from "../../src/own-app/web/check-session-on-focus.ts";

const originalFetch = globalThis.fetch;
const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
const originalWindow = globalThis.window;
const hadDocument = Object.prototype.hasOwnProperty.call(
  globalThis,
  "document",
);
const originalDocument = globalThis.document;

function restoreGlobals() {
  globalThis.fetch = originalFetch;
  if (hadWindow) {
    globalThis.window = originalWindow;
  } else {
    Reflect.deleteProperty(globalThis, "window");
  }
  if (hadDocument) {
    globalThis.document = originalDocument;
  } else {
    Reflect.deleteProperty(globalThis, "document");
  }
}

afterEach(() => {
  restoreGlobals();
});

describe("cid/own-app/web (Plan CID 3.1.2)", () => {
  test("fetchSession distingue abierta, cerrada y servicio caído (HTML, JSON sin usuario y error de red)", async () => {
    globalThis.fetch = (async () =>
      Response.json({ user: { id: "u1", name: "Ana" } })) as unknown as typeof fetch;
    expect(await fetchSession()).toEqual({
      status: "authenticated",
      user: { id: "u1", name: "Ana" },
    });

    globalThis.fetch = (async () =>
      Response.json({ user: null })) as unknown as typeof fetch;
    expect(await fetchSession()).toEqual({ status: "anonymous" });

    globalThis.fetch = (async () =>
      new Response("<html>502</html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      })) as unknown as typeof fetch;
    expect((await fetchSession()).status).toBe("unavailable");

    globalThis.fetch = (async () =>
      Response.json({ ok: true })) as unknown as typeof fetch;
    expect((await fetchSession()).status).toBe("unavailable");

    globalThis.fetch = (async () =>
      Response.json(
        { code: "SERVICE_UNAVAILABLE", error: "Servicio temporalmente caído." },
        { status: 503 },
      )) as unknown as typeof fetch;
    expect(await fetchSession()).toEqual({
      status: "unavailable",
      error: "Servicio temporalmente caído.",
    });

    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    expect((await fetchSession()).status).toBe("unavailable");
  });

  test("signOut envía el cuerpo de cada salida y conserva el aviso del servidor", async () => {
    const bodies: string[] = [];
    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      bodies.push(String(init?.body ?? ""));
      return Response.json({ ok: true });
    }) as unknown as typeof fetch;

    expect(await signOut("app")).toEqual({ ok: true });
    expect(await signOut("all")).toEqual({ ok: true });
    expect(bodies).toEqual(['{"onlyThisApp":true}', "{}"]);

    globalThis.fetch = (async () =>
      Response.json(
        { code: "SIGN_OUT_FAILED", error: "No se pudo cerrar ahora." },
        { status: 503 },
      )) as unknown as typeof fetch;
    expect(await signOut("all")).toEqual({
      ok: false,
      error: "No se pudo cerrar ahora.",
    });
  });

  test("watchSessionOnFocus: sin sesión no consulta, evita duplicados, respeta 5 s y solo avisa al cambiar", async () => {
    const windowListeners = new Map<string, Set<() => void>>();
    const docListeners = new Map<string, Set<() => void>>();
    let visibilityState = "visible";

    (globalThis as unknown as { window: unknown }).window = {
      addEventListener: (type: string, cb: () => void) => {
        if (!windowListeners.has(type)) windowListeners.set(type, new Set());
        windowListeners.get(type)!.add(cb);
      },
      removeEventListener: (type: string, cb: () => void) => {
        windowListeners.get(type)?.delete(cb);
      },
    };
    (globalThis as unknown as { document: unknown }).document = {
      get visibilityState() {
        return visibilityState;
      },
      addEventListener: (type: string, cb: () => void) => {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type)!.add(cb);
      },
      removeEventListener: (type: string, cb: () => void) => {
        docListeners.get(type)?.delete(cb);
      },
    };

    const fireFocus = () => {
      for (const cb of windowListeners.get("focus") ?? []) cb();
    };
    const fireVisibility = () => {
      for (const cb of docListeners.get("visibilitychange") ?? []) cb();
    };

    let nowMs = 10_000;
    let currentSession: SessionState | undefined = { status: "anonymous" };
    let changedCalls = 0;
    let fetchCalls = 0;
    let resolveFetch: ((res: Response) => void) | null = null;
    let nextResponse: () => Promise<Response> = async () =>
      Response.json({ user: { id: "u1", name: "Ana" } });

    globalThis.fetch = (() => {
      fetchCalls += 1;
      return nextResponse();
    }) as unknown as typeof fetch;

    const cleanup = watchSessionOnFocus({
      getSession: () => currentSession,
      onSessionChanged: () => {
        changedCalls += 1;
      },
      now: () => nowMs,
    });

    try {
      // Sin sesión abierta no consulta
      fireFocus();
      fireVisibility();
      await Promise.resolve();
      expect(fetchCalls).toBe(0);

      // Con sesión abierta, dos eventos seguidos hacen una sola consulta en curso
      currentSession = {
        status: "authenticated",
        user: { id: "u1", name: "Ana" },
      };
      nextResponse = () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        });
      fireFocus();
      fireVisibility();
      expect(fetchCalls).toBe(1);
      resolveFetch!(Response.json({ user: { id: "u1", name: "Ana" } }));
      await new Promise((r) => setTimeout(r, 0));
      expect(changedCalls).toBe(0);

      // A los 4 999 ms no repite
      nowMs += 4_999;
      nextResponse = async () => Response.json({ user: null });
      fireFocus();
      await new Promise((r) => setTimeout(r, 0));
      expect(fetchCalls).toBe(1);
      expect(changedCalls).toBe(0);

      // A los 5 000 ms sí consulta; si el servicio falla (503) NO avisa
      nowMs += 1;
      nextResponse = async () =>
        Response.json(
          { code: "SERVICE_UNAVAILABLE", error: "Caído" },
          { status: 503 },
        );
      fireFocus();
      await new Promise((r) => setTimeout(r, 0));
      expect(fetchCalls).toBe(2);
      expect(changedCalls).toBe(0);

      // Tras otros 5 000 ms, si la sesión se cerró, avisa
      nowMs += 5_000;
      nextResponse = async () => Response.json({ user: null });
      visibilityState = "visible";
      fireVisibility();
      await new Promise((r) => setTimeout(r, 0));
      expect(fetchCalls).toBe(3);
      expect(changedCalls).toBe(1);
    } finally {
      cleanup();
      expect(windowListeners.get("focus")?.size ?? 0).toBe(0);
      expect(docListeners.get("visibilitychange")?.size ?? 0).toBe(0);
    }
  });
});
