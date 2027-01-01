import { matchesSecret } from "../secret-comparison.ts";

export const INTERNAL_LOGOUT_PATH = "/api/internal/auth/logout";
export const LOGOUT_SERVICE_KEY_HEADER = "x-logout-service-key";
export const DEFAULT_LOGOUT_TIMEOUT_MS = 1_000;

const RETRY_DELAY_MS = 200;

export interface SendInternalLogoutOptions {
  url: string;
  serviceKey: string;
  userId: string;
  timeoutMs?: number;
}

export type SendInternalLogoutResult =
  | { ok: true }
  | { ok: false; reason: `http_${number}` | "timeout" | "connection" };

export interface ReadInternalLogoutOptions {
  expectedKey: string;
  receivedKey: string | null | undefined;
  body: unknown;
}

export type ReadInternalLogoutResult =
  | { status: "unauthorized" }
  | { status: "invalid_body" }
  | { status: "accepted"; userId: string };

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function postLogoutOnce(
  url: string,
  serviceKey: string,
  payload: string,
  signal: AbortSignal,
): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      [LOGOUT_SERVICE_KEY_HEADER]: serviceKey,
    },
    body: payload,
    redirect: "manual",
    signal,
  });
}

/**
 * Envía un aviso interno de cierre de sesión con un único tope compartido.
 * Reintenta una vez tras 200 ms solo si falla la conexión antes de vencer el tope.
 */
export async function sendInternalLogout(
  options: SendInternalLogoutOptions,
): Promise<SendInternalLogoutResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_LOGOUT_TIMEOUT_MS;
  const signal = AbortSignal.timeout(timeoutMs);
  const payload = JSON.stringify({ userId: options.userId });

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await postLogoutOnce(
        options.url,
        options.serviceKey,
        payload,
        signal,
      );
      if (response.ok) {
        return { ok: true };
      }
      return { ok: false, reason: `http_${response.status}` };
    } catch {
      if (signal.aborted) {
        return { ok: false, reason: "timeout" };
      }
      if (attempt === 0) {
        await waitForRetry(RETRY_DELAY_MS, signal);
        if (signal.aborted) {
          return { ok: false, reason: "timeout" };
        }
        continue;
      }
      return { ok: false, reason: "connection" };
    }
  }

  return { ok: false, reason: "connection" };
}

/**
 * Valida la clave de servicio y el cuerpo de un aviso interno de cierre de sesión.
 */
export function readInternalLogout(
  options: ReadInternalLogoutOptions,
): ReadInternalLogoutResult {
  const expectedKey = options.expectedKey;
  const receivedKey = options.receivedKey;
  if (!expectedKey || !receivedKey || !matchesSecret(expectedKey, receivedKey)) {
    return { status: "unauthorized" };
  }

  if (typeof options.body !== "object" || options.body === null) {
    return { status: "invalid_body" };
  }

  const userId = (options.body as { userId?: unknown }).userId;
  if (typeof userId !== "string" || userId.trim().length === 0) {
    return { status: "invalid_body" };
  }

  return { status: "accepted", userId };
}
