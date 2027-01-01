import {
  DEFAULT_SESSION_CACHE_TTL_MS,
  hashCookieValue,
} from "../../../server/session/session-cache-key.ts";
import {
  DEFAULT_SESSION_CACHE_MAX_ENTRIES,
  type SessionCache,
  type SessionCacheOptions,
  type SessionLoadResult,
  type SessionLookupResult,
  type SessionUser,
} from "./session-cache-types.ts";
import type { ThemePreference } from "../account/uid-client.ts";

export {
  DEFAULT_SESSION_CACHE_MAX_ENTRIES,
  type LoadedSession,
  type SessionCache,
  type SessionCacheOptions,
  type SessionLoadResult,
  type SessionLookupResult,
  type SessionUser,
} from "./session-cache-types.ts";

interface CacheEntry {
  user: SessionUser;
  theme?: ThemePreference;
  avatarUrl?: string | null;
  themeVersion: number;
  expiresAt: number;
}

export function createSessionCache(
  options: SessionCacheOptions = {},
): SessionCache {
  const ttlMs = options.ttlMs ?? DEFAULT_SESSION_CACHE_TTL_MS;
  const maxEntries = options.maxEntries ?? DEFAULT_SESSION_CACHE_MAX_ENTRIES;
  const now = options.now ?? (() => Date.now());

  const entries = new Map<string, CacheEntry>();
  const keysByUser = new Map<string, Set<string>>();
  const inFlight = new Map<
    string,
    { token: object; promise: Promise<SessionLookupResult> }
  >();
  let sequence = 0;
  let clearEpoch = 0;
  const forgottenUserSeq = new Map<string, number>();

  function unlinkUserKey(userId: string, key: string): void {
    const keys = keysByUser.get(userId);
    if (!keys) {
      return;
    }
    keys.delete(key);
    if (keys.size === 0) {
      keysByUser.delete(userId);
    }
  }

  function deleteEntry(key: string): void {
    const existing = entries.get(key);
    if (!existing) {
      return;
    }
    entries.delete(key);
    unlinkUserKey(existing.user.id, key);
  }

  function storeByKey(
    key: string,
    user: SessionUser,
    sessionExpiresAtMs?: number | null,
  ): void {
    const currentNow = now();
    const ttlLimit = currentNow + ttlMs;
    const expiresAt =
      typeof sessionExpiresAtMs === "number" &&
      Number.isFinite(sessionExpiresAtMs)
        ? Math.min(ttlLimit, sessionExpiresAtMs)
        : ttlLimit;

    if (expiresAt <= currentNow) {
      deleteEntry(key);
      return;
    }

    if (entries.has(key)) {
      deleteEntry(key);
    } else if (entries.size >= maxEntries) {
      const oldestKey = entries.keys().next().value;
      if (oldestKey !== undefined) {
        deleteEntry(oldestKey);
      }
    }

    entries.set(key, { user, themeVersion: 0, expiresAt });
    let userKeys = keysByUser.get(user.id);
    if (!userKeys) {
      userKeys = new Set<string>();
      keysByUser.set(user.id, userKeys);
    }
    userKeys.add(key);
  }

  return {
    rememberTheme(
      cookieValue: string,
      theme: ThemePreference | null,
      expectedVersion?: number,
      avatarUrl?: string | null,
    ): number | null {
      const key = hashCookieValue(cookieValue);
      const entry = entries.get(key);
      if (!entry) {
        return null;
      }
      if (entry.expiresAt <= now()) {
        deleteEntry(key);
        return null;
      }
      if (theme === null) {
        delete entry.theme;
        delete entry.avatarUrl;
        entry.themeVersion += 1;
        return entry.themeVersion;
      }
      if (
        expectedVersion !== undefined &&
        entry.themeVersion !== expectedVersion
      ) {
        return entry.themeVersion;
      }
      entry.theme = theme;
      if (avatarUrl !== undefined) {
        entry.avatarUrl = avatarUrl;
      }
      return entry.themeVersion;
    },

    forgetSession(cookieValue: string): void {
      const key = hashCookieValue(cookieValue);
      deleteEntry(key);
      inFlight.delete(key);
    },

    forgetUser(userId: string): void {
      const userKeys = keysByUser.get(userId);
      if (userKeys) {
        for (const key of Array.from(userKeys)) {
          deleteEntry(key);
          inFlight.delete(key);
        }
      }
      if (inFlight.size > 0) {
        forgottenUserSeq.set(userId, ++sequence);
      }
    },

    clear(): void {
      clearEpoch += 1;
      entries.clear();
      keysByUser.clear();
      inFlight.clear();
      forgottenUserSeq.clear();
    },

    async findSession(
      cookieValue: string,
      loader: () => Promise<SessionLoadResult>,
    ): Promise<SessionLookupResult> {
      const key = hashCookieValue(cookieValue);
      const cached = entries.get(key);
      if (cached) {
        if (cached.expiresAt > now()) {
          return {
            user: cached.user,
            ...(cached.theme !== undefined ? { theme: cached.theme } : {}),
            ...(cached.avatarUrl !== undefined
              ? { avatarUrl: cached.avatarUrl }
              : {}),
            themeVersion: cached.themeVersion,
            renewedCookie: null,
          };
        }
        deleteEntry(key);
      }

      const existing = inFlight.get(key);
      if (existing) {
        return existing.promise;
      }

      const token = {};
      const startEpoch = clearEpoch;
      const startSeq = ++sequence;
      const pending: Promise<SessionLookupResult> = (async () => {
        try {
          const loaded = await loader();
          // Si forgetSession, forgetUser o clear() borraron la entrada en curso, descartar el resultado.
          if (clearEpoch !== startEpoch || inFlight.get(key)?.token !== token) {
            return { user: null, themeVersion: 0, renewedCookie: null };
          }

          if (!loaded.session) {
            deleteEntry(key);
            return { user: null, themeVersion: 0, renewedCookie: null };
          }

          if ((forgottenUserSeq.get(loaded.session.user.id) ?? 0) > startSeq) {
            // Descartada durante la consulta: no guardar en caché, pero volver a
            // preguntar a AUID para no cerrar una sesión válida de otro dispositivo.
            const fresh = await loader();
            return {
              user: fresh.session?.user ?? null,
              themeVersion: 0,
              renewedCookie: fresh.renewedCookie,
            };
          }

          storeByKey(key, loaded.session.user, loaded.session.expiresAtMs);
          if (
            loaded.renewedCookie &&
            loaded.renewedCookie.value !== cookieValue
          ) {
            storeByKey(
              hashCookieValue(loaded.renewedCookie.value),
              loaded.session.user,
              loaded.session.expiresAtMs,
            );
          }

          return {
            user: loaded.session.user,
            themeVersion: 0,
            renewedCookie: loaded.renewedCookie,
          };
        } finally {
          if (inFlight.get(key)?.token === token) {
            inFlight.delete(key);
          }
          if (inFlight.size === 0) {
            forgottenUserSeq.clear();
          }
        }
      })();

      inFlight.set(key, { token, promise: pending });
      return pending;
    },
  };
}
