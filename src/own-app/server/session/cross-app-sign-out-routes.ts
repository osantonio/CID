import { Elysia } from "elysia";
import {
  INTERNAL_LOGOUT_PATH,
  LOGOUT_SERVICE_KEY_HEADER,
  readInternalLogout,
} from "../../../server/session/cross-app-sign-out.ts";
import { isJsonContentType, jsonResponse } from "../http/http-responses.ts";
import type { SessionCache } from "./session-cache.ts";

export interface InternalLogoutRoutesDeps {
  sessionCache: SessionCache;
  logoutServiceKey: string | null;
}

export function createInternalLogoutRoutes(deps: InternalLogoutRoutesDeps) {
  return new Elysia({ name: "own-app-internal-logout-routes" }).post(
    INTERNAL_LOGOUT_PATH,
    async ({ headers, request }) => {
      if (!deps.logoutServiceKey) {
        return jsonResponse({ error: "Not Found" }, 404);
      }

      if (!isJsonContentType(request.headers.get("content-type"))) {
        return jsonResponse(
          { error: "Content-Type debe ser application/json." },
          415,
        );
      }

      const body = (await request.json().catch(() => null)) as unknown;
      const result = readInternalLogout({
        expectedKey: deps.logoutServiceKey,
        receivedKey: headers[LOGOUT_SERVICE_KEY_HEADER],
        body,
      });

      if (result.status === "unauthorized") {
        return jsonResponse({ error: "Unauthorized" }, 401);
      }

      if (result.status === "invalid_body") {
        return jsonResponse({ error: "userId inválido." }, 400);
      }

      deps.sessionCache.forgetUser(result.userId);
      return jsonResponse({ ok: true }, 200);
    },
    { parse: "none" },
  );
}
