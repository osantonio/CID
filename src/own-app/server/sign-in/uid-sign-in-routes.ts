import { Elysia } from "elysia";
import { readClientContext } from "../../../server/request-client-info.ts";
import { isProduction } from "../../../server/env.ts";
import { matchesSecret } from "../../../server/secret-comparison.ts";
import { createAuidClient } from "../session/auid-client.ts";
import { logTag, type OwnAppDeps } from "../own-app-dependencies.ts";
import { ServiceUnavailableError } from "../http/service-request.ts";
import {
  getAuidCookieName,
  readSessionCookie,
  setSessionCookie,
} from "../session/session-cookie.ts";
import {
  UID_SIGN_IN_CALLBACK_PATH,
  clearUidSignIn,
  readUidSignIn,
  startUidSignIn,
} from "./uid-sign-in-flow.ts";

export interface UidSignInRoutesDeps extends OwnAppDeps {
  publicBaseUrl: string;
}

type CallbackErrorCode =
  | "cancelled"
  | "google_cancelled"
  | "google_not_linked"
  | "google_alternate"
  | "expired"
  | "limited"
  | "failed";

function mapCallbackError(
  errorParam: string,
  google: boolean,
): CallbackErrorCode {
  if (errorParam === "access_denied") {
    return google ? "google_cancelled" : "cancelled";
  }
  if (errorParam === "account_not_linked") {
    return "google_not_linked";
  }
  if (errorParam === "email_is_alternate") {
    return "google_alternate";
  }
  if (errorParam === "state_mismatch") {
    return "expired";
  }
  return "failed";
}

function redirectResponse(
  location: string,
  setCookies: string[] = [],
): Response {
  const headers = new Headers({
    location,
    "cache-control": "no-store",
  });
  for (const cookie of setCookies) {
    headers.append("set-cookie", cookie);
  }
  return new Response(null, { status: 302, headers });
}

function redirectToSignInError(
  errorCode: CallbackErrorCode,
  setCookies: string[] = [],
): Response {
  return redirectResponse(`/sign-in?error=${errorCode}`, setCookies);
}

export function createUidSignInRoutes(deps: UidSignInRoutesDeps) {
  const auidCookieName = getAuidCookieName(deps.auidOptions.auidUrl);
  const checkProd = deps.isProd ?? isProduction;
  const now = deps.now ?? (() => Date.now());
  const tag = logTag(deps.appId);
  const redirectUri = new URL(
    UID_SIGN_IN_CALLBACK_PATH,
    deps.publicBaseUrl,
  ).toString();

  return new Elysia({ name: "own-app-uid-sign-in-routes", prefix: "/api/auth" })
    .get("/usuario-id", async ({ request }) => {
      const url = new URL(request.url);
      const google = url.searchParams.get("google") === "1";
      const create = url.searchParams.get("create") === "1";
      const { authorizeUrl, setCookie } = await startUidSignIn({
        appId: deps.appId,
        auidPublicUrl: deps.auidOptions.auidUrl,
        uidPublicUrl: deps.uidOptions.uidUrl,
        publicBaseUrl: deps.publicBaseUrl,
        clientId: deps.auidOptions.clientId,
        create,
        google,
        production: checkProd(),
      });
      return redirectResponse(authorizeUrl, [setCookie]);
    })
    .get("/usuario-id/callback", async ({ headers, request, server }) => {
      const prod = checkProd();
      const params = new URL(request.url).searchParams;
      const flow = readUidSignIn(deps.appId, headers.cookie, prod);
      const receivedState = params.get("state")?.trim() ?? "";

      // Sin cookie o con state distinto: no borrar la cookie para no romper un recorrido legítimo.
      if (
        !flow ||
        !receivedState ||
        !matchesSecret(flow.state, receivedState)
      ) {
        return redirectToSignInError("expired");
      }

      const clearFlowCookie = clearUidSignIn(deps.appId, prod);
      const errorParam = params.get("error")?.trim() ?? "";
      if (errorParam === "signup_disabled" && flow.google) {
        return redirectResponse("/api/auth/usuario-id?create=1", [
          clearFlowCookie,
        ]);
      }
      if (errorParam) {
        return redirectToSignInError(mapCallbackError(errorParam, flow.google), [
          clearFlowCookie,
        ]);
      }

      const code = params.get("code")?.trim() ?? "";
      if (!code) {
        return redirectToSignInError("failed", [clearFlowCookie]);
      }

      const clientContext = readClientContext(
        request,
        server,
        deps.clientIpHeader,
      );
      const auidClient = createAuidClient(deps.auidOptions, clientContext);

      let result;
      try {
        result = await auidClient.exchangeCode({
          code,
          redirectUri,
          codeVerifier: flow.codeVerifier,
        });
      } catch (error) {
        if (error instanceof ServiceUnavailableError) {
          console.error(
            `${tag} Fallo en ${error.service} al cambiar el código:`,
            error.message,
          );
        } else {
          console.error(
            `${tag} Error inesperado al cambiar el código:`,
            error instanceof Error ? error.name : "UnknownError",
          );
        }
        return redirectToSignInError("failed", [clearFlowCookie]);
      }

      if (result.status === 429) {
        return redirectToSignInError("limited", [clearFlowCookie]);
      }

      if (!result.ok) {
        const oauthError =
          typeof result.data?.error === "string"
            ? result.data.error
            : "unknown";
        console.error(`${tag} AUID rechazó el intercambio de código:`, {
          status: result.status,
          error: oauthError,
        });
        return redirectToSignInError("failed", [clearFlowCookie]);
      }

      const sessionCookie = readSessionCookie(
        result.setCookies,
        auidCookieName,
        now(),
      );
      if (!sessionCookie) {
        console.error(
          `${tag} AUID completó el acceso sin cookie de sesión; comprueba que la app esté marcada como propia (mark-own-app).`,
        );
        return redirectToSignInError("failed", [clearFlowCookie]);
      }

      return redirectResponse("/", [
        clearFlowCookie,
        setSessionCookie(
          deps.appId,
          sessionCookie.value,
          sessionCookie.maxAgeSeconds,
          prod,
        ),
      ]);
    });
}
