export interface AuthErrorResponse {
  status: number;
  code: string;
  error: string;
}

export const INVALID_CONTENT_TYPE_ERROR: AuthErrorResponse = {
  status: 415,
  code: "INVALID_CONTENT_TYPE",
  error:
    "No pudimos leer los datos enviados. Recarga la página e inténtalo de nuevo.",
};

export const INVALID_ORIGIN_ERROR: AuthErrorResponse = {
  status: 403,
  code: "INVALID_ORIGIN",
  error:
    "No pudimos comprobar desde qué página se envió. Recarga la página e inténtalo de nuevo.",
};

export const SERVICE_UNAVAILABLE_ERROR: AuthErrorResponse = {
  status: 503,
  code: "SERVICE_UNAVAILABLE",
  error:
    "No pudimos conectar con el servicio de cuentas. Inténtalo de nuevo en unos segundos.",
};

export const SIGN_OUT_FAILED_ERROR: AuthErrorResponse = {
  status: 503,
  code: "SIGN_OUT_FAILED",
  error: "No pudimos cerrar la sesión y sigue abierta. Inténtalo de nuevo.",
};
