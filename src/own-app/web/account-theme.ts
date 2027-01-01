import { useEffect, useState } from "react";
import type { ThemePreference, createThemeStore } from "../../ui/theme/theme-store.ts";

function isValidTheme(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function readAvatarUrl(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function useAccountTheme(
  { changedEvent, applyTheme }: ReturnType<typeof createThemeStore>,
  userId: string | null,
): string | null {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setAvatarUrl(null);
      return;
    }

    let cancelled = false;
    let overriddenByUser = false;
    const controller = new AbortController();

    function handleUserChoice() {
      overriddenByUser = true;
    }

    window.addEventListener(changedEvent, handleUserChoice);

    void fetch("/api/theme", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          return;
        }
        const payload = (await response.json().catch(() => null)) as {
          theme?: unknown;
          avatarUrl?: unknown;
        } | null;
        if (cancelled) {
          return;
        }
        setAvatarUrl(readAvatarUrl(payload?.avatarUrl));
        if (overriddenByUser || !isValidTheme(payload?.theme)) {
          return;
        }
        applyTheme(payload.theme);
      })
      .catch(() => {
        // Si UID no responde, queda el tema del navegador y el avatar en iniciales.
      });

    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener(changedEvent, handleUserChoice);
    };
  }, [userId, changedEvent, applyTheme]);

  return avatarUrl;
}

export function saveAccountTheme(theme: ThemePreference): void {
  void fetch("/api/theme", {
    method: "PATCH",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ theme }),
  }).catch(() => {});
}
