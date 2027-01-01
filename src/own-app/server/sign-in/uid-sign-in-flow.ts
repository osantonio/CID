export const UID_SIGN_IN_CALLBACK_PATH = "/api/auth/usuario-id/callback";
const FLOW_MAX_AGE_SECONDS = 600;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

export interface UidSignInFlowState {
  state: string;
  codeVerifier: string;
  google: boolean;
}

export interface StartUidSignInParams {
  appId: string;
  auidPublicUrl: string;
  uidPublicUrl: string;
  publicBaseUrl: string;
  clientId: string;
  create: boolean;
  google?: boolean;
  production: boolean;
}

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomBase64Url32(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return toBase64Url(new Uint8Array(digest));
}

export function getFlowCookieName(appId: string, production: boolean): string {
  return production ? `__Host-${appId}_flow` : `${appId}_flow`;
}

export async function startUidSignIn(
  params: StartUidSignInParams,
): Promise<{ authorizeUrl: string; setCookie: string }> {
  const state = randomBase64Url32();
  const codeVerifier = randomBase64Url32();
  const codeChallenge = await computeCodeChallenge(codeVerifier);
  const redirectUri = new URL(
    UID_SIGN_IN_CALLBACK_PATH,
    params.publicBaseUrl,
  ).toString();

  const google = params.google === true;
  const authorizeUrl = google
    ? new URL("/api/auth/google", params.uidPublicUrl)
    : new URL("/api/auth/oauth2/authorize", params.auidPublicUrl);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", params.clientId);
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "openid");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");
  if (!google) {
    authorizeUrl.searchParams.set(
      "prompt",
      params.create ? "create" : "select_account",
    );
  }

  const setCookie = new Bun.Cookie(
    getFlowCookieName(params.appId, params.production),
    `${state}.${codeVerifier}.${google ? "g" : "u"}`,
    {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: params.production,
      maxAge: FLOW_MAX_AGE_SECONDS,
    },
  ).serialize();

  return {
    authorizeUrl: authorizeUrl.toString(),
    setCookie,
  };
}

export function readUidSignIn(
  appId: string,
  cookieHeader: string | undefined,
  production: boolean,
): UidSignInFlowState | null {
  if (!cookieHeader?.trim()) {
    return null;
  }
  const map = new Bun.CookieMap(cookieHeader);
  const raw = map.get(getFlowCookieName(appId, production));
  if (!raw) {
    return null;
  }
  const parts = raw.split(".");
  if (parts.length !== 2 && parts.length !== 3) {
    return null;
  }
  const [state, codeVerifier, mode] = parts;
  if (
    !state ||
    !codeVerifier ||
    !BASE64URL_PATTERN.test(state) ||
    !BASE64URL_PATTERN.test(codeVerifier)
  ) {
    return null;
  }
  if (parts.length === 3 && mode !== "g" && mode !== "u") {
    return null;
  }
  return { state, codeVerifier, google: mode === "g" };
}

export function clearUidSignIn(appId: string, production: boolean): string {
  return new Bun.Cookie(getFlowCookieName(appId, production), "", {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: production,
    maxAge: 0,
  }).serialize();
}
