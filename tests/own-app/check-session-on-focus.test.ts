import { describe, expect, it } from "bun:test";
import {
  shouldInvalidateSessionOnFocus,
  type SessionState,
} from "../../src/own-app/web/session-api.ts";

describe("Revalidación de sesión al volver el foco (Plan CID 3.1.2)", () => {
  const ana: SessionState = {
    status: "authenticated",
    user: { id: "u1", name: "Ana" },
  };
  const luis: SessionState = {
    status: "authenticated",
    user: { id: "u2", name: "Luis" },
  };
  const anonymous: SessionState = { status: "anonymous" };
  const unavailable: SessionState = {
    status: "unavailable",
    error: "Sin conexión",
  };

  it("ignora unavailable para no borrar formularios sin guardar", () => {
    expect(shouldInvalidateSessionOnFocus(ana, unavailable)).toBe(false);
  });

  it("invalida cuando la sesión pasa a anónima", () => {
    expect(shouldInvalidateSessionOnFocus(ana, anonymous)).toBe(true);
  });

  it("invalida cuando cambia el usuario autenticado", () => {
    expect(shouldInvalidateSessionOnFocus(ana, luis)).toBe(true);
  });

  it("no invalida cuando sigue siendo el mismo usuario", () => {
    expect(
      shouldInvalidateSessionOnFocus(ana, {
        status: "authenticated",
        user: { id: "u1", name: "Ana Actualizada" },
      }),
    ).toBe(false);
  });

  it("no invalida cuando la sesión actual no está autenticada", () => {
    expect(shouldInvalidateSessionOnFocus(undefined, anonymous)).toBe(false);
    expect(shouldInvalidateSessionOnFocus(anonymous, ana)).toBe(false);
    expect(shouldInvalidateSessionOnFocus(unavailable, anonymous)).toBe(false);
  });
});
