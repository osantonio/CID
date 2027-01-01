import type { ClientContext } from "../../../server/request-client-info.ts";
import { formatAuidCookieHeader } from "../session/session-cookie.ts";
import { ServiceUnavailableError, requestService } from "../http/service-request.ts";
import {
  DEFAULT_UID_ACTION_TIMEOUT_MS,
  DEFAULT_UID_READ_TIMEOUT_MS,
  readAccountNames,
  readDataController,
  readProfileAvatarUrl,
  readProfileTheme,
  type AccountNames,
  type DataController,
  type NavbarProfile,
  type ThemePreference,
  type UidClient,
  type UidClientOptions,
  type UidGetThemeParams,
  type UidUpdateThemeParams,
} from "./uid-parsers.ts";

export {
  DEFAULT_UID_ACTION_TIMEOUT_MS,
  DEFAULT_UID_READ_TIMEOUT_MS,
  isThemePreference,
  type AccountNames,
  type DataController,
  type NavbarProfile,
  type ThemePreference,
  type UidClient,
  type UidClientOptions,
  type UidGetThemeParams,
  type UidUpdateThemeParams,
} from "./uid-parsers.ts";

export function createUidClient(
  options: UidClientOptions,
  clientContext: ClientContext,
): UidClient {
  const baseUrl = (options.uidInternalUrl?.trim() || options.uidUrl).replace(
    /\/+$/,
    "",
  );
  const readTimeoutMs = options.readTimeoutMs ?? DEFAULT_UID_READ_TIMEOUT_MS;
  const actionTimeoutMs =
    options.actionTimeoutMs ?? DEFAULT_UID_ACTION_TIMEOUT_MS;

  function buildForwardHeaders(
    base: Record<string, string>,
  ): Record<string, string> {
    const headers: Record<string, string> = { ...base };
    if (clientContext.userAgent) {
      headers["user-agent"] = clientContext.userAgent;
    }
    if (options.clientIpHeader && clientContext.ip) {
      headers[options.clientIpHeader] = clientContext.ip;
    }
    return headers;
  }

  return {
    async getTheme(params: UidGetThemeParams): Promise<ThemePreference> {
      const { theme } = await this.getThemeAndAvatar(params);
      return theme;
    },

    async getThemeAndAvatar(params: UidGetThemeParams): Promise<NavbarProfile> {
      const endpoint = "/api/profile/me";
      const response = await requestService({
        service: "uid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "GET",
        headers: buildForwardHeaders({
          accept: "application/json",
          cookie: formatAuidCookieHeader(
            params.auidCookieName,
            params.cookieValue,
          ),
        }),
        timeoutMs: readTimeoutMs,
      });

      if (!response.ok) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} respondió ${response.status}.`,
          false,
        );
      }

      const theme = readProfileTheme(response.data);
      if (!theme) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} devolvió un tema no válido.`,
          false,
        );
      }

      return {
        theme,
        avatarUrl: readProfileAvatarUrl(response.data, options.uidUrl),
      };
    },

    async updateTheme(params: UidUpdateThemeParams): Promise<ThemePreference> {
      const endpoint = "/api/profile/me";
      const response = await requestService({
        service: "uid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "PATCH",
        headers: buildForwardHeaders({
          "content-type": "application/json",
          accept: "application/json",
          origin: params.origin,
          cookie: formatAuidCookieHeader(
            params.auidCookieName,
            params.cookieValue,
          ),
        }),
        body: { theme: params.theme },
        timeoutMs: actionTimeoutMs,
      });

      if (!response.ok) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} respondió ${response.status}.`,
          false,
        );
      }

      const theme = readProfileTheme(response.data);
      if (!theme) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} devolvió un tema no válido.`,
          false,
        );
      }

      return theme;
    },

    async getDataController(): Promise<DataController | null> {
      const endpoint = "/api/data-controller";
      const response = await requestService({
        service: "uid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "GET",
        headers: buildForwardHeaders({ accept: "application/json" }),
        timeoutMs: readTimeoutMs,
      });

      if (response.status !== 200) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} respondió ${response.status}.`,
          false,
        );
      }

      const parsed = readDataController(response.data);
      if (!parsed.ok) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} devolvió datos del responsable incompletos.`,
          false,
        );
      }

      return parsed.controller;
    },

    async getAccountNames(params: UidGetThemeParams): Promise<AccountNames> {
      const endpoint = "/api/profile/me";
      const response = await requestService({
        service: "uid",
        url: `${baseUrl}${endpoint}`,
        endpoint,
        method: "GET",
        headers: buildForwardHeaders({
          accept: "application/json",
          cookie: formatAuidCookieHeader(
            params.auidCookieName,
            params.cookieValue,
          ),
        }),
        timeoutMs: readTimeoutMs,
      });

      if (response.status !== 200) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} respondió ${response.status}.`,
          false,
        );
      }

      const names = readAccountNames(response.data);
      if (!names) {
        throw new ServiceUnavailableError(
          "uid",
          `UID ${endpoint} devolvió nombres de cuenta incompletos.`,
          false,
        );
      }

      return names;
    },
  };
}
