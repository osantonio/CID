export const DEFAULT_UID_READ_TIMEOUT_MS = 3_000;
export const DEFAULT_UID_ACTION_TIMEOUT_MS = 12_000;

export type ThemePreference = "light" | "dark" | "system";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export interface UidClientOptions {
  uidUrl: string;
  uidInternalUrl?: string | null;
  clientIpHeader: string | null;
  readTimeoutMs?: number;
  actionTimeoutMs?: number;
}

export interface UidGetThemeParams {
  cookieValue: string;
  auidCookieName: string;
}

export interface UidUpdateThemeParams {
  cookieValue: string;
  auidCookieName: string;
  theme: ThemePreference;
  origin: string;
}

export interface DataController {
  name: string;
  city: string;
  address: string;
  email: string;
  phone: string;
}

export interface AccountNames {
  firstName: string;
  lastName: string;
  displayName: string;
}

export interface NavbarProfile {
  theme: ThemePreference;
  avatarUrl: string | null;
}

export interface UidClient {
  getTheme(params: UidGetThemeParams): Promise<ThemePreference>;
  getThemeAndAvatar(params: UidGetThemeParams): Promise<NavbarProfile>;
  updateTheme(params: UidUpdateThemeParams): Promise<ThemePreference>;
  getDataController(): Promise<DataController | null>;
  getAccountNames(params: UidGetThemeParams): Promise<AccountNames>;
}

export function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function readAccountNames(
  data: Record<string, unknown> | null,
): AccountNames | null {
  const profile =
    typeof data?.profile === "object" &&
    data.profile !== null &&
    !Array.isArray(data.profile)
      ? (data.profile as Record<string, unknown>)
      : null;
  if (!profile) {
    return null;
  }
  if (
    typeof profile.firstName !== "string" ||
    typeof profile.lastName !== "string" ||
    typeof profile.displayName !== "string"
  ) {
    return null;
  }
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    displayName: profile.displayName,
  };
}

export function readDataController(
  data: Record<string, unknown> | null,
): { ok: true; controller: DataController | null } | { ok: false } {
  if (!data || !("controller" in data)) {
    return { ok: false };
  }
  if (data.controller === null) {
    return { ok: true, controller: null };
  }
  if (typeof data.controller !== "object" || Array.isArray(data.controller)) {
    return { ok: false };
  }

  const raw = data.controller as Record<string, unknown>;
  const name = readNonEmptyString(raw.name);
  const city = readNonEmptyString(raw.city);
  const address = readNonEmptyString(raw.address);
  const email = readNonEmptyString(raw.email);
  const phone = readNonEmptyString(raw.phone);
  if (!name || !city || !address || !email || !phone) {
    return { ok: false };
  }

  return {
    ok: true,
    controller: { name, city, address, email, phone },
  };
}

export function readProfileTheme(
  data: Record<string, unknown> | null,
): ThemePreference | null {
  const profile =
    typeof data?.profile === "object" && data.profile !== null
      ? (data.profile as { theme?: unknown })
      : null;
  return isThemePreference(profile?.theme) ? profile.theme : null;
}

export function readProfileAvatarUrl(
  data: Record<string, unknown> | null,
  publicUidUrl: string,
): string | null {
  const profile =
    typeof data?.profile === "object" && data.profile !== null
      ? (data.profile as { avatarUrl?: unknown })
      : null;
  const raw = readNonEmptyString(profile?.avatarUrl);
  if (!raw) {
    return null;
  }
  if (raw.startsWith("/")) {
    try {
      return new URL(raw, publicUidUrl).toString();
    } catch {
      return null;
    }
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
