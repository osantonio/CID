const DEFAULT_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export interface ParsedSessionCookie {
  value: string;
  maxAgeSeconds: number;
}

function decodeCookieValue(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function getAuidCookieName(auidUrl: string): string {
  const protocol = new URL(auidUrl).protocol;
  return protocol === "https:"
    ? "__Secure-auid.session_token"
    : "auid.session_token";
}

export function getSessionCookieName(
  appId: string,
  production: boolean,
): string {
  return production ? `__Host-${appId}_session` : `${appId}_session`;
}

export function readSessionCookie(
  setCookies: string[],
  auidCookieName: string,
  nowMs: number = Date.now(),
): ParsedSessionCookie | null {
  let found: ParsedSessionCookie | null = null;

  for (const header of setCookies) {
    let parsed: Bun.Cookie;
    try {
      parsed = Bun.Cookie.parse(header);
    } catch {
      continue;
    }

    if (parsed.name !== auidCookieName) {
      continue;
    }

    const decoded = decodeCookieValue(parsed.value);
    if (!decoded) {
      found = null;
      continue;
    }

    let maxAgeSeconds = DEFAULT_SESSION_MAX_AGE_SECONDS;
    if (typeof parsed.maxAge === "number" && Number.isFinite(parsed.maxAge)) {
      if (parsed.maxAge <= 0) {
        found = null;
        continue;
      }
      maxAgeSeconds = Math.floor(parsed.maxAge);
    } else if (parsed.expires instanceof Date) {
      const remaining = Math.floor((parsed.expires.getTime() - nowMs) / 1000);
      if (remaining <= 0) {
        found = null;
        continue;
      }
      maxAgeSeconds = remaining;
    }

    found = {
      value: decoded,
      maxAgeSeconds,
    };
  }

  return found;
}

export function readOwnSessionCookie(
  appId: string,
  cookieHeader: string | undefined,
  production: boolean,
): string | null {
  if (!cookieHeader?.trim()) {
    return null;
  }
  const map = new Bun.CookieMap(cookieHeader);
  const value = map.get(getSessionCookieName(appId, production));
  return value && value.length > 0 ? value : null;
}

export function formatAuidCookieHeader(
  auidCookieName: string,
  decodedValue: string,
): string {
  return `${auidCookieName}=${encodeURIComponent(decodedValue)}`;
}

export function setSessionCookie(
  appId: string,
  decodedValue: string,
  maxAgeSeconds: number,
  production: boolean,
): string {
  return new Bun.Cookie(getSessionCookieName(appId, production), decodedValue, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: maxAgeSeconds,
  }).serialize();
}

export function clearSessionCookie(appId: string, production: boolean): string {
  return new Bun.Cookie(getSessionCookieName(appId, production), "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: 0,
  }).serialize();
}
