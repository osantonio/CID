import { Elysia } from "elysia";
import { readClientContext } from "../../../server/request-client-info.ts";
import { isProduction } from "../../../server/env.ts";
import { createAuidClient } from "./auid-client.ts";
import {
  INVALID_CONTENT_TYPE_ERROR,
  INVALID_ORIGIN_ERROR,
  SERVICE_UNAVAILABLE_ERROR,
  SIGN_OUT_FAILED_ERROR,
} from "../http/auth-error-messages.ts";
import {
  errorResponse,
  isJsonContentType,
  jsonResponse,
} from "../http/http-responses.ts";
import { logTag, type OwnAppDeps } from "../own-app-dependencies.ts";
import { ServiceUnavailableError } from "../http/service-request.ts";
import {
  clearSessionCookie,
  readOwnSessionCookie,
  setSessionCookie,
} from "./session-cookie.ts";

export function createAuthRoutes(deps: OwnAppDeps) {
  const checkProd = deps.isProd ?? isProduction;
  const tag = logTag(deps.appId);

  return new Elysia({ name: "own-app-auth-routes", prefix: "/api/auth" })
    .onBeforeHandle(({ request }) => {
      if (request.method !== "POST") {
        return;
      }
      if (!isJsonContentType(request.headers.get("content-type"))) {
        return errorResponse(INVALID_CONTENT_TYPE_ERROR);
      }
      const origin = request.headers.get("origin")?.trim();
      if (!origin) {
        return errorResponse(INVALID_ORIGIN_ERROR);
      }
    })
    .get("/session", async ({ headers, request, server }) => {
      const prod = checkProd();
      const cookieValue = readOwnSessionCookie(deps.appId, headers.cookie, prod);
      if (!cookieValue) {
        return jsonResponse({ user: null }, 200);
      }

      const clientContext = readClientContext(
        request,
        server,
        deps.clientIpHeader,
      );
      const auidClient = createAuidClient(deps.auidOptions, clientContext);

      try {
        const result = await deps.sessionCache.findSession(cookieValue, () =>
          auidClient.getSession(cookieValue),
        );
        if (!result.user) {
          return jsonResponse({ user: null }, 200, [
            clearSessionCookie(deps.appId, prod),
          ]);
        }
        const cookies = result.renewedCookie
          ? [
              setSessionCookie(
                deps.appId,
                result.renewedCookie.value,
                result.renewedCookie.maxAgeSeconds,
                prod,
              ),
            ]
          : [];
        return jsonResponse({ user: result.user }, 200, cookies);
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          console.error(`${tag} Fallo en ${error.service}:`, error.message);
          return errorResponse(SERVICE_UNAVAILABLE_ERROR);
        }
        throw error;
      }
    })
    .post("/sign-out", async ({ headers, request, server }) => {
      const prod = checkProd();
      const cookieValue = readOwnSessionCookie(deps.appId, headers.cookie, prod);
      if (!cookieValue) {
        return jsonResponse({ ok: true }, 200, [
          clearSessionCookie(deps.appId, prod),
        ]);
      }

      const origin = headers.origin!.trim();
      const rawBody = (await request.json().catch(() => null)) as unknown;
      const onlyThisApp =
        typeof rawBody === "object" &&
        rawBody !== null &&
        (rawBody as { onlyThisApp?: unknown }).onlyThisApp === true;
      const clientContext = readClientContext(
        request,
        server,
        deps.clientIpHeader,
      );
      const auidClient = createAuidClient(deps.auidOptions, clientContext);

      try {
        const result = await auidClient.signOut({
          cookieValue,
          origin,
          onlyThisApp,
        });
        if (!result.ok && result.status !== 401) {
          const code =
            typeof result.data?.code === "string" ? result.data.code : null;
          if (code === "INVALID_ORIGIN" || code === "MISSING_OR_NULL_ORIGIN") {
            return errorResponse(INVALID_ORIGIN_ERROR);
          }
          console.error(`${tag} AUID sign-out respondió ${result.status}.`);
          return errorResponse(SIGN_OUT_FAILED_ERROR);
        }
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          console.error(`${tag} Fallo en ${error.service}:`, error.message);
          return errorResponse(SIGN_OUT_FAILED_ERROR);
        }
        throw error;
      }

      deps.sessionCache.forgetSession(cookieValue);
      return jsonResponse({ ok: true }, 200, [
        clearSessionCookie(deps.appId, prod),
      ]);
    });
}
