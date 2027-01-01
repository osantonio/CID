import {
  fetchSession,
  shouldInvalidateSessionOnFocus,
  type SessionState,
} from "./session-api.ts";

export const FOCUS_REVALIDATION_MIN_INTERVAL_MS = 5_000;

export interface WatchSessionOnFocusOptions {
  getSession: () => SessionState | undefined;
  onSessionChanged: () => void | Promise<void>;
  minIntervalMs?: number;
  now?: () => number;
}

export function watchSessionOnFocus({
  getSession,
  onSessionChanged,
  minIntervalMs = FOCUS_REVALIDATION_MIN_INTERVAL_MS,
  now = Date.now,
}: WatchSessionOnFocusOptions): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let checking = false;
  let lastCheckAt = -Infinity;

  const revalidate = async (): Promise<void> => {
    const currentNow = now();
    if (checking || currentNow - lastCheckAt < minIntervalMs) {
      return;
    }

    const currentSession = getSession();
    if (currentSession?.status !== "authenticated") {
      return;
    }

    checking = true;
    lastCheckAt = currentNow;
    try {
      const nextSession = await fetchSession();
      if (shouldInvalidateSessionOnFocus(currentSession, nextSession)) {
        void onSessionChanged();
      }
    } finally {
      checking = false;
    }
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      void revalidate();
    }
  };

  const onFocus = () => {
    void revalidate();
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("focus", onFocus);

  return () => {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("focus", onFocus);
  };
}
