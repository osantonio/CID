export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export function parseThemePreference(value: unknown): ThemePreference {
  if (value === "light" || value === "dark" || value === "system") {
    return value;
  }
  return "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

function getSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function createThemeStore(appId: string) {
  const storageKey = `${appId}-theme`;
  const changedEvent = `${appId}:theme-changed`;

  function getStoredTheme(): ThemePreference {
    if (typeof window === "undefined") {
      return "system";
    }
    try {
      return parseThemePreference(window.localStorage.getItem(storageKey));
    } catch {
      return "system";
    }
  }

  function applyTheme(
    preference: ThemePreference,
    options: { persist?: boolean; notify?: boolean } = {},
  ): ResolvedTheme {
    const { persist = true, notify = true } = options;
    const normalized = parseThemePreference(preference);
    const resolved = resolveTheme(normalized, getSystemPrefersDark());

    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", resolved === "dark");
      document.documentElement.style.colorScheme = resolved;
    }

    if (persist && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(storageKey, normalized);
      } catch {
        // Ignora si el navegador bloquea storage
      }
    }

    if (notify && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(changedEvent, {
          detail: { theme: normalized, resolved },
        }),
      );
    }

    return resolved;
  }

  function initThemeListener(): () => void {
    if (typeof window === "undefined" || !window.matchMedia) {
      return () => {};
    }

    applyTheme(getStoredTheme(), { persist: false, notify: false });

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      const current = getStoredTheme();
      if (current === "system") {
        applyTheme("system", { persist: false, notify: true });
      }
    };

    mediaQuery.addEventListener("change", onMediaChange);
    return () => {
      mediaQuery.removeEventListener("change", onMediaChange);
    };
  }

  return {
    storageKey,
    changedEvent,
    getStoredTheme,
    applyTheme,
    initThemeListener,
  };
}
