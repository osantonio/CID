import type { ParsedSessionCookie } from "./session-cookie.ts";
import type { ThemePreference } from "../account/uid-client.ts";

export const DEFAULT_SESSION_CACHE_MAX_ENTRIES = 10_000;

export interface SessionUser {
  id: string;
  name: string;
}

export interface LoadedSession {
  user: SessionUser;
  expiresAtMs: number | null;
}

export interface SessionLoadResult {
  session: LoadedSession | null;
  renewedCookie: ParsedSessionCookie | null;
}

export interface SessionLookupResult {
  user: SessionUser | null;
  theme?: ThemePreference;
  avatarUrl?: string | null;
  themeVersion: number;
  renewedCookie: ParsedSessionCookie | null;
}

export interface SessionCacheOptions {
  ttlMs?: number;
  maxEntries?: number;
  now?: () => number;
}

export interface SessionCache {
  findSession(
    cookieValue: string,
    loader: () => Promise<SessionLoadResult>,
  ): Promise<SessionLookupResult>;
  rememberTheme(
    cookieValue: string,
    theme: ThemePreference | null,
    expectedVersion?: number,
    avatarUrl?: string | null,
  ): number | null;
  forgetSession(cookieValue: string): void;
  forgetUser(userId: string): void;
  clear(): void;
}
