import { Elysia } from "elysia";
import {
  INVALID_CONTENT_TYPE_ERROR,
  INVALID_ORIGIN_ERROR,
  SERVICE_UNAVAILABLE_ERROR,
} from "../http/auth-error-messages.ts";
import {
  errorResponse,
  isJsonContentType,
  jsonResponse,
} from "../http/http-responses.ts";
import { logTag, type OwnAppDeps } from "../own-app-dependencies.ts";
import { ServiceUnavailableError } from "../http/service-request.ts";
import { getAuidCookieName } from "../session/session-cookie.ts";
import { resolveSession } from "../session/resolve-session.ts";
import {
  createUidClient,
  isThemePreference,
  type ThemePreference,
} from "./uid-client.ts";

export function createThemeRoutes(deps: OwnAppDeps) {
  const auidCookieName = getAuidCookieName(deps.auidOptions.auidUrl);
  const tag = logTag(deps.appId);

  function beginThemeUpdateForCookies(
    cookieValue: string,
    renewedValue: string | null,
  ): { cookieVersion: number | null; renewedVersion: number | null } {
    const cookieVersion = deps.sessionCache.rememberTheme(cookieValue, null);
    const renewedVersion =
      renewedValue && renewedValue !== cookieValue
        ? deps.sessionCache.rememberTheme(renewedValue, null)
        : null;
    return { cookieVersion, renewedVersion };
  }

  function rememberForCookies(
    cookieValue: string,
    renewedValue: string | null,
    theme: ThemePreference,
    versions: { cookieVersion: number | null; renewedVersion: number | null },
    avatarUrl?: string | null,
  ): void {
    if (versions.cookieVersion !== null) {
      deps.sessionCache.rememberTheme(
        cookieValue,
        theme,
        versions.cookieVersion,
        avatarUrl,
      );
    }
    if (
      renewedValue &&
      renewedValue !== cookieValue &&
      versions.renewedVersion !== null
    ) {
      deps.sessionCache.rememberTheme(
        renewedValue,
        theme,
        versions.renewedVersion,
        avatarUrl,
      );
    }
  }

  return new Elysia({ name: "own-app-theme-routes", prefix: "/api/theme" })
    .onBeforeHandle(({ request }) => {
      if (request.method !== "PATCH") {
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
    .get("", async ({ headers, request, server }) => {
      const resolved = await resolveSession(
        deps,
        headers.cookie,
        request,
        server,
      );
      if (!resolved.ok) {
        return resolved.response;
      }

      if (resolved.cachedTheme !== undefined) {
        return jsonResponse(
          {
            theme: resolved.cachedTheme,
            avatarUrl: resolved.cachedAvatarUrl ?? null,
          },
          200,
          resolved.cookies,
        );
      }

      const uidClient = createUidClient(deps.uidOptions, resolved.clientContext);
      try {
        const { theme, avatarUrl } = await uidClient.getThemeAndAvatar({
          cookieValue: resolved.effectiveCookie,
          auidCookieName,
        });
        rememberForCookies(
          resolved.cookieValue,
          resolved.renewedValue,
          theme,
          {
            cookieVersion: resolved.themeVersion,
            renewedVersion: resolved.renewedValue ? resolved.themeVersion : null,
          },
          avatarUrl,
        );
        return jsonResponse({ theme, avatarUrl }, 200, resolved.cookies);
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          console.error(`${tag} Fallo en ${error.service}:`, error.message);
          return errorResponse(SERVICE_UNAVAILABLE_ERROR, resolved.cookies);
        }
        throw error;
      }
    })
    .patch("", async ({ body, headers, request, server }) => {
      const resolved = await resolveSession(
        deps,
        headers.cookie,
        request,
        server,
      );
      if (!resolved.ok) {
        return resolved.response;
      }

      const rawTheme =
        typeof body === "object" && body !== null
          ? (body as { theme?: unknown }).theme
          : undefined;
      if (!isThemePreference(rawTheme)) {
        return jsonResponse(
          { code: "INVALID_THEME", error: "Tema no válido." },
          400,
          resolved.cookies,
        );
      }

      const versions = beginThemeUpdateForCookies(
        resolved.cookieValue,
        resolved.renewedValue,
      );

      const uidClient = createUidClient(deps.uidOptions, resolved.clientContext);
      try {
        const updatedTheme = await uidClient.updateTheme({
          cookieValue: resolved.effectiveCookie,
          auidCookieName,
          theme: rawTheme,
          origin: headers.origin!.trim(),
        });
        rememberForCookies(
          resolved.cookieValue,
          resolved.renewedValue,
          updatedTheme,
          versions,
        );
        return jsonResponse({ theme: updatedTheme }, 200, resolved.cookies);
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          console.error(`${tag} Fallo en ${error.service}:`, error.message);
          return errorResponse(SERVICE_UNAVAILABLE_ERROR, resolved.cookies);
        }
        throw error;
      }
    });
}
