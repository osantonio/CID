export type ServiceName = "auid" | "uid";

export class ServiceUnavailableError extends Error {
  readonly service: ServiceName;
  readonly outcomeUnknown: boolean;

  constructor(
    service: ServiceName,
    message: string,
    outcomeUnknown: boolean,
    cause?: unknown,
  ) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = "ServiceUnavailableError";
    this.service = service;
    this.outcomeUnknown = outcomeUnknown;
  }
}

export interface ServiceJsonResponse {
  status: number;
  ok: boolean;
  data: Record<string, unknown> | null;
  headers: Headers;
  setCookies: string[];
}

export interface ServiceRequestParams {
  service: ServiceName;
  url: string;
  endpoint: string;
  method: "GET" | "POST" | "PATCH";
  headers: Record<string, string>;
  body?: Record<string, unknown> | URLSearchParams;
  timeoutMs: number;
}

function tryParseJson(
  text: string,
): { ok: true; value: unknown } | { ok: false; error: unknown } {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (error) {
    return { ok: false, error };
  }
}

export async function requestService(
  params: ServiceRequestParams,
): Promise<ServiceJsonResponse> {
  const isRead = params.method === "GET";
  let response: Response;
  let text: string;

  try {
    const serializedBody =
      params.body instanceof URLSearchParams
        ? params.body.toString()
        : params.body !== undefined
          ? JSON.stringify(params.body)
          : undefined;
    // Sin seguir redirecciones, para no entregar la identificación de la app a otro sitio.
    response = await fetch(params.url, {
      method: params.method,
      headers: params.headers,
      body: serializedBody,
      redirect: "manual",
      signal: AbortSignal.timeout(params.timeoutMs),
    });
    text = await response.text();
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    if (isTimeout) {
      throw new ServiceUnavailableError(
        params.service,
        `${params.service.toUpperCase()} ${params.endpoint} agotó el tope de ${params.timeoutMs} ms.`,
        !isRead,
        error,
      );
    }
    throw new ServiceUnavailableError(
      params.service,
      `No se pudo conectar con ${params.service.toUpperCase()} en ${params.endpoint}.`,
      false,
      error,
    );
  }

  if (response.status >= 500) {
    let outcomeUnknown = false;
    if (params.service === "uid" && response.status === 503 && text) {
      const parsed = tryParseJson(text);
      if (
        parsed.ok &&
        typeof parsed.value === "object" &&
        parsed.value !== null &&
        !Array.isArray(parsed.value) &&
        (parsed.value as { code?: unknown }).code === "AUID_RESULT_UNKNOWN"
      ) {
        outcomeUnknown = true;
      }
    }
    throw new ServiceUnavailableError(
      params.service,
      `${params.service.toUpperCase()} ${params.endpoint} respondió ${response.status}.`,
      outcomeUnknown,
    );
  }

  if (!text) {
    return {
      status: response.status,
      ok: response.ok,
      data: null,
      headers: response.headers,
      setCookies: response.headers.getSetCookie(),
    };
  }

  const parsed = tryParseJson(text);
  if (!parsed.ok) {
    throw new ServiceUnavailableError(
      params.service,
      `${params.service.toUpperCase()} ${params.endpoint} devolvió un contenido no válido (${response.status}).`,
      false,
      parsed.error,
    );
  }

  if (
    parsed.value !== null &&
    (typeof parsed.value !== "object" || Array.isArray(parsed.value))
  ) {
    throw new ServiceUnavailableError(
      params.service,
      `${params.service.toUpperCase()} ${params.endpoint} devolvió un contenido no válido (${response.status}).`,
      false,
    );
  }

  const data = parsed.value as Record<string, unknown> | null;
  if (
    params.service === "auid" &&
    response.status === 403 &&
    data?.code === "APP_NOT_ALLOWED"
  ) {
    throw new ServiceUnavailableError(
      "auid",
      `AUID ${params.endpoint} rechazó el acceso de la app (APP_NOT_ALLOWED): revisa AUID_CLIENT_ID, AUID_CLIENT_SECRET y mark-own-app.`,
      false,
    );
  }

  return {
    status: response.status,
    ok: response.ok,
    data,
    headers: response.headers,
    setCookies: response.headers.getSetCookie(),
  };
}
