import type { AuthErrorResponse } from "./auth-error-messages.ts";

export function isJsonContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  setCookies: string[] = [],
): Response {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  for (const cookie of setCookies) {
    headers.append("set-cookie", cookie);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

export function errorResponse(
  err: AuthErrorResponse,
  setCookies: string[] = [],
): Response {
  return jsonResponse(
    { code: err.code, error: err.error },
    err.status,
    setCookies,
  );
}
