import {
  readClientContext,
  type ClientContext,
  type ClientIpSource,
} from "../../server/client-context.ts";
import { isProduction } from "../../server/env.ts";
import { createAuidClient } from "./auid-client.ts";
import { SERVICE_UNAVAILABLE_ERROR } from "./auth-messages.ts";
import { errorResponse, jsonResponse } from "./http-responses.ts";
import { logTag, type OwnAppDeps } from "./own-app.ts";
import { ServiceUnavailableError } from "./service-request.ts";
import type { SessionUser } from "./session-cache.ts";
import {
  clearSessionCookie,
  readOwnSessionCookie,
  setSessionCookie,
} from "./session-cookie.ts";
import type { ThemePreference } from "./uid-client.ts";

export type ResolvedSession =
  | { ok: false; response: Response }
  | {
      ok: true;
      user: SessionUser;
      cookieValue: string;
      renewedValue: string | null;
      effectiveCookie: string;
      cachedTheme?: ThemePreference;
      cachedAvatarUrl?: string | null;
      themeVersion: number;
      cookies: string[];
      clientContext: ClientContext;
    };

export async function resolveSession(
  deps: OwnAppDeps,
  cookieHeader: string | undefined,
  request: Request,
  server: ClientIpSource | null,
): Promise<ResolvedSession> {
  const checkProd = deps.isProd ?? isProduction;
  const prod = checkProd();
  const cookieValue = readOwnSessionCookie(deps.appId, cookieHeader, prod);
  if (!cookieValue) {
    return {
      ok: false,
      response: jsonResponse(
        { code: "UNAUTHORIZED", error: "Unauthorized" },
        401,
      ),
    };
  }

  const clientContext = readClientContext(request, server, deps.clientIpHeader);
  const auidClient = createAuidClient(deps.auidOptions, clientContext);

  let sessionResult;
  try {
    sessionResult = await deps.sessionCache.findSession(cookieValue, () =>
      auidClient.getSession(cookieValue),
    );
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      console.error(
        `${logTag(deps.appId)} Fallo en ${error.service}:`,
        error.message,
      );
      return { ok: false, response: errorResponse(SERVICE_UNAVAILABLE_ERROR) };
    }
    throw error;
  }

  if (!sessionResult.user) {
    return {
      ok: false,
      response: jsonResponse(
        { code: "UNAUTHORIZED", error: "Unauthorized" },
        401,
        [clearSessionCookie(deps.appId, prod)],
      ),
    };
  }

  const renewedValue = sessionResult.renewedCookie?.value ?? null;
  const cookies = sessionResult.renewedCookie
    ? [
        setSessionCookie(
          deps.appId,
          sessionResult.renewedCookie.value,
          sessionResult.renewedCookie.maxAgeSeconds,
          prod,
        ),
      ]
    : [];

  return {
    ok: true,
    user: sessionResult.user,
    cookieValue,
    renewedValue,
    effectiveCookie: renewedValue ?? cookieValue,
    cachedTheme: sessionResult.theme,
    cachedAvatarUrl: sessionResult.avatarUrl,
    themeVersion: sessionResult.themeVersion,
    cookies,
    clientContext,
  };
}
