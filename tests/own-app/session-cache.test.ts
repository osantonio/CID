import { describe, expect, it } from "bun:test";
import { DEFAULT_SESSION_CACHE_TTL_MS } from "../../src/server/session/session-cache-key.ts";
import {
  DEFAULT_SESSION_CACHE_MAX_ENTRIES,
  createSessionCache,
  type SessionLoadResult,
} from "../../src/own-app/server/session/session-cache.ts";

describe("Caché de sesiones en memoria de own-app (Plan CID 3.1.1)", () => {
  it("50 consultas simultáneas de una sesión hacen una sola pregunta y todas reciben la cookie renovada", async () => {
    let nowMs = 1_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    let loaderCalls = 0;
    let release!: (result: SessionLoadResult) => void;
    const loader = () => {
      loaderCalls += 1;
      return new Promise<SessionLoadResult>((resolve) => {
        release = resolve;
      });
    };

    const promises = Array.from({ length: 50 }, () =>
      cache.findSession("tok_50", loader),
    );
    expect(loaderCalls).toBe(1);

    release({
      session: {
        user: { id: "u1", name: "Ana Pérez" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: { value: "tok_50_renewed", maxAgeSeconds: 604_800 },
    });

    const results = await Promise.all(promises);
    expect(loaderCalls).toBe(1);
    for (const res of results) {
      expect(res.user).toEqual({ id: "u1", name: "Ana Pérez" });
      expect(res.renewedCookie).toEqual({
        value: "tok_50_renewed",
        maxAgeSeconds: 604_800,
      });
    }
  });

  it("a los 5 minutos vuelve a preguntar y una sesión cerrada desde fuera deja de valer", async () => {
    let nowMs = 2_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    let calls = 0;
    let active = true;
    const loader = async (): Promise<SessionLoadResult> => {
      calls += 1;
      if (!active) {
        return { session: null, renewedCookie: null };
      }
      return {
        session: {
          user: { id: "u2", name: "Luis Gómez" },
          expiresAtMs: nowMs + 3_600_000,
        },
        renewedCookie: null,
      };
    };

    const first = await cache.findSession("tok_ttl", loader);
    expect(first.user).toEqual({ id: "u2", name: "Luis Gómez" });
    expect(calls).toBe(1);

    // Justo antes de los 5 minutos sigue en caché aunque ya se haya cerrado fuera
    active = false;
    nowMs += DEFAULT_SESSION_CACHE_TTL_MS - 1;
    const cached = await cache.findSession("tok_ttl", loader);
    expect(cached.user).toEqual({ id: "u2", name: "Luis Gómez" });
    expect(calls).toBe(1);

    // A los 5 minutos exactos vuelve a consultar y detecta la sesión cerrada
    nowMs += 1;
    const expired = await cache.findSession("tok_ttl", loader);
    expect(expired.user).toBeNull();
    expect(calls).toBe(2);
  });

  it("una sesión que vence antes de 5 minutos no se recuerda de más", async () => {
    let nowMs = 3_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    let calls = 0;
    const loader = async (): Promise<SessionLoadResult> => {
      calls += 1;
      return {
        session: {
          user: { id: "u3", name: "Marta Sol" },
          expiresAtMs: nowMs + 60_000, // vence en 1 minuto (< 5 minutos)
        },
        renewedCookie: null,
      };
    };

    await cache.findSession("tok_short", loader);
    expect(calls).toBe(1);

    nowMs += 59_999;
    await cache.findSession("tok_short", loader);
    expect(calls).toBe(1);

    nowMs += 1;
    await cache.findSession("tok_short", loader);
    expect(calls).toBe(2);
  });

  it("forgetSession borra al instante, también con una consulta en curso", async () => {
    let nowMs = 4_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    // Caso 1: ya recordada
    await cache.findSession("tok_forget_1", async () => ({
      session: {
        user: { id: "u4", name: "Carlos" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));
    cache.forgetSession("tok_forget_1");
    let calls1 = 0;
    const res1 = await cache.findSession("tok_forget_1", async () => {
      calls1 += 1;
      return { session: null, renewedCookie: null };
    });
    expect(calls1).toBe(1);
    expect(res1.user).toBeNull();

    // Caso 2: con consulta en curso que resuelve después de forgetSession
    let release!: (result: SessionLoadResult) => void;
    const inFlightPromise = cache.findSession(
      "tok_forget_2",
      () =>
        new Promise<SessionLoadResult>((resolve) => {
          release = resolve;
        }),
    );

    cache.forgetSession("tok_forget_2");

    // La respuesta atrasada llega con la sesión todavía válida, pero debe descartarse
    release({
      session: {
        user: { id: "u4", name: "Carlos" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    });
    const discarded = await inFlightPromise;
    expect(discarded.user).toBeNull();

    // Y no debe haber quedado guardada en caché
    let calls2 = 0;
    const after = await cache.findSession("tok_forget_2", async () => {
      calls2 += 1;
      return { session: null, renewedCookie: null };
    });
    expect(calls2).toBe(1);
    expect(after.user).toBeNull();
  });

  it("un fallo de AUID no se recuerda ni se confunde con una sesión cerrada", async () => {
    let nowMs = 5_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    let attempt = 0;
    const loader = async (): Promise<SessionLoadResult> => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("AUID no disponible");
      }
      return {
        session: {
          user: { id: "u5", name: "Nora" },
          expiresAtMs: nowMs + 3_600_000,
        },
        renewedCookie: null,
      };
    };

    await expect(cache.findSession("tok_err", loader)).rejects.toThrow(
      "AUID no disponible",
    );
    expect(attempt).toBe(1);

    // En la siguiente llamada vuelve a preguntar y obtiene la sesión
    const recovered = await cache.findSession("tok_err", loader);
    expect(attempt).toBe(2);
    expect(recovered.user).toEqual({ id: "u5", name: "Nora" });
  });

  it("al llegar a 10 000 sesiones, entra la nueva y sale la más antigua", async () => {
    let nowMs = 6_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    for (let i = 0; i < DEFAULT_SESSION_CACHE_MAX_ENTRIES; i += 1) {
      await cache.findSession(`tok_${i}`, async () => ({
        session: {
          user: { id: `u_${i}`, name: `User ${i}` },
          expiresAtMs: nowMs + 3_600_000,
        },
        renewedCookie: null,
      }));
    }

    // Entra la 10 001 -> sale tok_0
    await cache.findSession("tok_extra", async () => ({
      session: {
        user: { id: "u_extra", name: "User Extra" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));

    let missCalls = 0;
    const evicted = await cache.findSession("tok_0", async () => {
      missCalls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(missCalls).toBe(1);
    expect(evicted.user).toBeNull();

    // tok_1 y tok_extra siguen en memoria sin llamar al loader
    let hitCalls = 0;
    const second = await cache.findSession("tok_1", async () => {
      hitCalls += 1;
      return { session: null, renewedCookie: null };
    });
    const extra = await cache.findSession("tok_extra", async () => {
      hitCalls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(hitCalls).toBe(0);
    expect(second.user).toEqual({ id: "u_1", name: "User 1" });
    expect(extra.user).toEqual({ id: "u_extra", name: "User Extra" });
  });

  it("forgetUser borra todas las sesiones de ese usuario sin afectar a otros", async () => {
    let nowMs = 7_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    await cache.findSession("tok_u1_a", async () => ({
      session: {
        user: { id: "u1", name: "Ana" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));
    await cache.findSession("tok_u1_b", async () => ({
      session: {
        user: { id: "u1", name: "Ana" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));
    await cache.findSession("tok_u2_a", async () => ({
      session: {
        user: { id: "u2", name: "Luis" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));

    cache.forgetUser("u1");

    let u1Calls = 0;
    const res1a = await cache.findSession("tok_u1_a", async () => {
      u1Calls += 1;
      return { session: null, renewedCookie: null };
    });
    const res1b = await cache.findSession("tok_u1_b", async () => {
      u1Calls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(u1Calls).toBe(2);
    expect(res1a.user).toBeNull();
    expect(res1b.user).toBeNull();

    let u2Calls = 0;
    const res2 = await cache.findSession("tok_u2_a", async () => {
      u2Calls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(u2Calls).toBe(0);
    expect(res2.user).toEqual({ id: "u2", name: "Luis" });
  });

  it("forgetUser durante una consulta en curso impide que la respuesta atrasada quede guardada", async () => {
    let nowMs = 8_000_000;
    const cache = createSessionCache({ now: () => nowMs });

    let loaderCalls = 0;
    let release!: (result: SessionLoadResult) => void;
    const pending = cache.findSession("tok_race_u1", () => {
      loaderCalls += 1;
      if (loaderCalls === 1) {
        return new Promise<SessionLoadResult>((resolve) => {
          release = resolve;
        });
      }
      return Promise.resolve({ session: null, renewedCookie: null });
    });

    cache.forgetUser("u_race");

    release({
      session: {
        user: { id: "u_race", name: "Race User" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    });

    const discarded = await pending;
    expect(loaderCalls).toBe(2);
    expect(discarded.user).toBeNull();

    let nextCalls = 0;
    const after = await cache.findSession("tok_race_u1", async () => {
      nextCalls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(nextCalls).toBe(1);
    expect(after.user).toBeNull();
  });

  it("forgetUser durante una consulta en curso mantiene viva una sesión válida de otro dispositivo sin guardarla en caché", async () => {
    let nowMs = 8_500_000;
    const cache = createSessionCache({ now: () => nowMs });

    let loaderCalls = 0;
    let release!: (result: SessionLoadResult) => void;
    const pending = cache.findSession("tok_race_mobile", () => {
      loaderCalls += 1;
      if (loaderCalls === 1) {
        return new Promise<SessionLoadResult>((resolve) => {
          release = resolve;
        });
      }
      return Promise.resolve({
        session: {
          user: { id: "u_multi", name: "Ana Móvil" },
          expiresAtMs: nowMs + 3_600_000,
        },
        renewedCookie: { value: "tok_race_mobile_renewed", maxAgeSeconds: 3600 },
      });
    });

    cache.forgetUser("u_multi");

    release({
      session: {
        user: { id: "u_multi", name: "Ana Móvil" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    });

    const result = await pending;
    expect(loaderCalls).toBe(2);
    expect(result.user).toEqual({ id: "u_multi", name: "Ana Móvil" });
    expect(result.renewedCookie).toEqual({
      value: "tok_race_mobile_renewed",
      maxAgeSeconds: 3600,
    });

    // Tampoco debe haber quedado guardada en caché
    let nextCalls = 0;
    await cache.findSession("tok_race_mobile", async () => {
      nextCalls += 1;
      return { session: null, renewedCookie: null };
    });
    expect(nextCalls).toBe(1);
  });

  it("forgetUser y clear mantienen coherente el índice tras expulsiones por maxEntries", async () => {
    let nowMs = 9_000_000;
    const cache = createSessionCache({ maxEntries: 2, now: () => nowMs });

    await cache.findSession("tok_a1", async () => ({
      session: {
        user: { id: "ua", name: "A" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));
    await cache.findSession("tok_b1", async () => ({
      session: {
        user: { id: "ub", name: "B" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));
    // Expulsa tok_a1
    await cache.findSession("tok_a2", async () => ({
      session: {
        user: { id: "ua", name: "A" },
        expiresAtMs: nowMs + 3_600_000,
      },
      renewedCookie: null,
    }));

    cache.forgetUser("ua");

    let callsA2 = 0;
    const resA2 = await cache.findSession("tok_a2", async () => {
      callsA2 += 1;
      return { session: null, renewedCookie: null };
    });
    expect(callsA2).toBe(1);
    expect(resA2.user).toBeNull();

    let callsB1 = 0;
    const resB1 = await cache.findSession("tok_b1", async () => {
      callsB1 += 1;
      return { session: null, renewedCookie: null };
    });
    expect(callsB1).toBe(0);
    expect(resB1.user).toEqual({ id: "ub", name: "B" });

    cache.clear();
    let callsAfterClear = 0;
    const resB1After = await cache.findSession("tok_b1", async () => {
      callsAfterClear += 1;
      return { session: null, renewedCookie: null };
    });
    expect(callsAfterClear).toBe(1);
    expect(resB1After.user).toBeNull();
  });
});
