import { describe, expect, test } from "bun:test";
import {
  createThemeStore,
  parseThemePreference,
  resolveTheme,
} from "../../src/ui/theme/theme-store.ts";

describe("cid/ui/theme-store (Plan 1.2.1)", () => {
  test("normaliza valores desconocidos hacia system", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("invalido")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference(undefined)).toBe("system");
  });

  test("resuelve correctamente light, dark y system según prefers-color-scheme", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("system", true)).toBe("dark");
  });

  test("con tema del sistema sigue cambios de prefers-color-scheme en vivo y funciona si localStorage falla", () => {
    const prevWindow = globalThis.window;
    const prevDocument = globalThis.document;

    let prefersDark = false;
    const mediaListeners = new Set<() => void>();
    const classes = new Set<string>();
    const style = { colorScheme: "" };
    const events: Array<{ theme?: string; resolved?: string }> = [];

    const store = createThemeStore("demo");

    const fakeWindow = {
      localStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
      },
      matchMedia: () => ({
        get matches() {
          return prefersDark;
        },
        addEventListener: (_event: string, cb: () => void) => {
          mediaListeners.add(cb);
        },
        removeEventListener: (_event: string, cb: () => void) => {
          mediaListeners.delete(cb);
        },
      }),
      dispatchEvent: (
        event: CustomEvent<{ theme?: string; resolved?: string }>,
      ) => {
        if (event.type === "demo:theme-changed") {
          events.push(event.detail);
        }
        return true;
      },
    };

    const fakeDocument = {
      documentElement: {
        classList: {
          toggle: (name: string, force?: boolean) => {
            if (force) classes.add(name);
            else classes.delete(name);
            return force ?? false;
          },
        },
        style,
      },
    };

    try {
      (globalThis as unknown as { window: unknown }).window = fakeWindow;
      (globalThis as unknown as { document: unknown }).document = fakeDocument;

      expect(store.storageKey).toBe("demo-theme");
      expect(store.changedEvent).toBe("demo:theme-changed");

      const cleanup = store.initThemeListener();
      expect(mediaListeners.size).toBe(1);
      expect(classes.has("dark")).toBe(false);
      expect(style.colorScheme).toBe("light");

      // Dispositivo cambia a oscuro con la página abierta
      prefersDark = true;
      for (const listener of mediaListeners) listener();
      expect(classes.has("dark")).toBe(true);
      expect(style.colorScheme).toBe("dark");
      expect(events.at(-1)).toEqual({ theme: "system", resolved: "dark" });

      // Dispositivo vuelve a claro
      prefersDark = false;
      for (const listener of mediaListeners) listener();
      expect(classes.has("dark")).toBe(false);
      expect(style.colorScheme).toBe("light");
      expect(events.at(-1)).toEqual({ theme: "system", resolved: "light" });

      // Elegir oscuro con localStorage bloqueado sigue aplicando el tema sin lanzar
      expect(store.applyTheme("dark")).toBe("dark");
      expect(classes.has("dark")).toBe(true);

      cleanup();
      expect(mediaListeners.size).toBe(0);
    } finally {
      (globalThis as unknown as { window: unknown }).window = prevWindow;
      (globalThis as unknown as { document: unknown }).document = prevDocument;
    }
  });
});
