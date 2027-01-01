import { Elysia } from "elysia";
import { matchesSecret } from "../../../server/secret-comparison.ts";
import { isJsonContentType, jsonResponse } from "../http/http-responses.ts";
import { logTag } from "../own-app-dependencies.ts";
import type { SessionCache } from "../session/session-cache.ts";

export interface DeletionRoutesDeps {
  appId: string;
  sessionCache: SessionCache;
  serviceKey: string | null;
  deleteAccountData: (accountId: string) => Promise<void>;
}

export function createDeletionRoutes(deps: DeletionRoutesDeps) {
  const serviceKeyHeader = `x-${deps.appId}-service-key`;
  const tag = logTag(deps.appId);

  return new Elysia({ name: "own-app-account-deletion-routes" }).post(
    "/internal/account-deletion",
    async ({ headers, request }) => {
      const configuredKey = deps.serviceKey;
      const receivedKey = headers[serviceKeyHeader]?.trim() ?? "";
      if (
        !configuredKey ||
        !receivedKey ||
        !matchesSecret(configuredKey, receivedKey)
      ) {
        return jsonResponse({ error: "Not Found" }, 404);
      }

      if (!isJsonContentType(request.headers.get("content-type"))) {
        return jsonResponse(
          { error: "Content-Type debe ser application/json." },
          415,
        );
      }

      const rawBody = (await request.json().catch(() => null)) as unknown;
      const accountId =
        typeof rawBody === "object" &&
        rawBody !== null &&
        typeof (rawBody as { accountId?: unknown }).accountId === "string"
          ? (rawBody as { accountId: string }).accountId.trim()
          : "";

      if (!accountId || accountId.length > 128) {
        return jsonResponse({ error: "accountId inválido." }, 400);
      }

      await deps.deleteAccountData(accountId);
      deps.sessionCache.clear();
      console.info(`${tag} Datos borrados para cuenta:`, { accountId });
      return jsonResponse({ deleted: true }, 200);
    },
    { parse: "none" },
  );
}
