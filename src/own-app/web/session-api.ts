export interface AuthUser {
  id: string;
  name: string;
}

export type SessionState =
  | { status: "authenticated"; user: AuthUser }
  | { status: "anonymous" }
  | { status: "unavailable"; error: string };

export type SignOutScope = "all" | "app";

export type SignOutResult = { ok: true } | { ok: false; error: string };

const DEFAULT_UNAVAILABLE_ERROR =
  "No pudimos conectar con el servicio de cuentas. Inténtalo de nuevo en unos segundos.";

function readCodedError(payload: unknown, fallback: string): string {
  if (
    typeof payload === "object" &&
    payload !== null &&
    typeof (payload as { code?: unknown }).code === "string" &&
    (payload as { code: string }).code.trim().length > 0 &&
    typeof (payload as { error?: unknown }).error === "string" &&
    (payload as { error: string }).error.trim().length > 0
  ) {
    return (payload as { error: string }).error.trim();
  }
  return fallback;
}

function readAuthUser(payload: unknown): AuthUser | null {
  if (typeof payload !== "object" || payload === null) {
    return null;
  }
  const rawUser = (payload as { user?: unknown }).user;
  if (typeof rawUser !== "object" || rawUser === null) {
    return null;
  }
  const id = (rawUser as { id?: unknown }).id;
  if (typeof id !== "string" || id.trim().length === 0) {
    return null;
  }
  const name = (rawUser as { name?: unknown }).name;
  return {
    id: id.trim(),
    name: typeof name === "string" ? name.trim() : "",
  };
}

export async function fetchSession(): Promise<SessionState> {
  try {
    const response = await fetch("/api/auth/session", {
      credentials: "same-origin",
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      return {
        status: "unavailable",
        error: readCodedError(payload, DEFAULT_UNAVAILABLE_ERROR),
      };
    }

    const user = readAuthUser(payload);
    if (user) {
      return { status: "authenticated", user };
    }

    if (
      typeof payload === "object" &&
      payload !== null &&
      (payload as { user?: unknown }).user === null
    ) {
      return { status: "anonymous" };
    }

    return { status: "unavailable", error: DEFAULT_UNAVAILABLE_ERROR };
  } catch {
    return { status: "unavailable", error: DEFAULT_UNAVAILABLE_ERROR };
  }
}

export function shouldInvalidateSessionOnFocus(
  currentSession: SessionState | undefined,
  nextSession: SessionState,
): boolean {
  if (currentSession?.status !== "authenticated") {
    return false;
  }
  if (nextSession.status === "anonymous") {
    return true;
  }
  if (nextSession.status === "authenticated") {
    return nextSession.user.id !== currentSession.user.id;
  }
  return false;
}

export async function signOut(
  scope: SignOutScope = "all",
): Promise<SignOutResult> {
  try {
    const response = await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(scope === "app" ? { onlyThisApp: true } : {}),
    });
    const payload = (await response.json().catch(() => null)) as unknown;

    if (!response.ok) {
      return {
        ok: false,
        error: readCodedError(
          payload,
          "No pudimos cerrar la sesión y sigue abierta. Inténtalo de nuevo.",
        ),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "No pudimos cerrar la sesión y sigue abierta. Inténtalo de nuevo.",
    };
  }
}
