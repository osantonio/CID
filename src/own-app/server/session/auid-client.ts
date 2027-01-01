import type { ClientContext } from "../../../server/request-client-info.ts";
import {
  ServiceUnavailableError,
  requestService,
  type ServiceJsonResponse,
} from "../http/service-request.ts";
import type { SessionLoadResult } from "./session-cache.ts";
import {
  formatAuidCookieHeader,
  getAuidCookieName,
  readSessionCookie,
} from "./session-cookie.ts";

export const DEFAULT_AUID_READ_TIMEOUT_MS = 2_500;
export const DEFAULT_AUID_ACTION_TIMEOUT_MS = 10_000;

export interface AuidClientOptions {
  auidUrl: string;
  auidInternalUrl?: string | null;
  clientId: string;
  clientSecret: string;
  readTimeoutMs?: number;
  actionTimeoutMs?: number;
  now?: () => number;
}

export interface AuidClient {
  signOut(params: {
    cookieValue: string;
    origin: string;
    onlyThisApp?: boolean;
  }): Promise<ServiceJsonResponse>;
  exchangeCode(params: {
    code: string;
    redirectUri: string;
    codeVerifier: string;
  }): Promise<ServiceJsonResponse>;
  getSession(cookieValue: string): Promise<SessionLoadResult>;
}

function readOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function parseExpiresAtMs(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function createAuidClient(
  options: AuidClientOptions,
  clientContext: ClientContext,
): AuidClient {
  const baseUrl = (options.auidInternalUrl?.trim() || options.auidUrl).replace(
    /\/+$/,
    "",
  );
  const auidCookieName = getAuidCookieName(options.auidUrl);
  const readTimeoutMs = options.readTimeoutMs ?? DEFAULT_AUID_READ_TIMEOUT_MS;
  const actionTimeoutMs =
    options.actionTimeoutMs ?? DEFAULT_AUID_ACTION_TIMEOUT_MS;
  const now = options.now ?? (() => Date.now());
  const basicAuth = `Basic ${Buffer.from(
    `${encodeURIComponent(options.clientId)}:${encodeURIComponent(options.clientSecret)}`,
    "utf8",
  ).toString("base64")}`;

  function buildHeaders(extra: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      accept: "application/json",
      authorization: basicAuth,
      ...extra,
    };
    if (clientContext.ip) {
      headers["x-auid-client-ip"] = clientContext.ip;
    }
    if (clientContext.userAgent) {
      headers["user-agent"] = clientContext.userAgent;
    }
    return headers;
  }

  function postAction(
    endpoint: string,
    body: Record<string, unknown>,
    origin: string,
    extraHeaders: Record<string, string> = {},
  ): Promise<ServiceJsonResponse> {
    return requestService({
      service: "auid",
      url: `${baseUrl}${endpoint}`,
      endpoint,
      method: "POST",
      headers: buildHeaders({
        "content-type": "application/json",
        origin,
        ...extraHeaders,
      }),
      body,
      timeoutMs: actionTimeoutMs,
    });
  }

  return {
    signOut({ cookieValue, origin, onlyThisApp }) {
      return postAction(
        "/api/auth/sign-out",
        { onlyThisApp: onlyThisApp === true },
        origin,
        {
          cookie: formatAuidCookieHeader(auidCookieName, cookieValue),
        },
      );
    },

    exchangeCode({ code, redirectUri, codeVerifier }) {
      const endpoint = "/api/auth/oauth2/token";
      const form = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      });

      return requestService({
        service: "auid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "POST",
        headers: buildHeaders({
          "content-type": "application/x-www-form-urlencoded",
        }),
        body: form,
        timeoutMs: actionTimeoutMs,
      });
    },

    async getSession(cookieValue: string): Promise<SessionLoadResult> {
      const endpoint = "/api/auth/get-session";
      const result = await requestService({
        service: "auid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "GET",
        headers: buildHeaders({
          cookie: formatAuidCookieHeader(auidCookieName, cookieValue),
        }),
        timeoutMs: readTimeoutMs,
      });

      // Un 200 con null significa sesión inválida; cualquier estado distinto de 200 es fallo.
      if (result.status !== 200) {
        throw new ServiceUnavailableError(
          "auid",
          `AUID ${endpoint} respondió ${result.status}.`,
          false,
        );
      }

      if (result.data === null) {
        return { session: null, renewedCookie: null };
      }

      const rawUser =
        typeof result.data.user === "object" && result.data.user !== null
          ? (result.data.user as { id?: unknown; name?: unknown })
          : null;
      const userId = readOptionalString(rawUser?.id);
      if (!userId) {
        return { session: null, renewedCookie: null };
      }

      const userName =
        typeof rawUser?.name === "string" ? rawUser.name.trim() : "";
      const rawSession =
        typeof result.data.session === "object" && result.data.session !== null
          ? (result.data.session as { expiresAt?: unknown })
          : null;

      return {
        session: {
          user: { id: userId, name: userName },
          expiresAtMs: parseExpiresAtMs(rawSession?.expiresAt),
        },
        renewedCookie: readSessionCookie(
          result.setCookies,
          auidCookieName,
          now(),
        ),
      };
    },
  };
}
