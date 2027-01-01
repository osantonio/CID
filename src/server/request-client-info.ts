export interface ClientContext {
  ip: string | null;
  userAgent: string | null;
}

export interface ClientIpSource {
  requestIP(request: Request): { address: string } | null;
}

/**
 * Extrae la IP y el navegador de quien hace la petición, tomando la última IP
 * añadida por el proxy de confianza cuando está configurada la cabecera.
 */
export function readClientContext(
  request: Request,
  server: ClientIpSource | null,
  proxyIpHeader: string | null,
): ClientContext {
  // Un proxy añade al final la IP que él vio; lo anterior lo puede inventar el cliente.
  const proxyIp = proxyIpHeader
    ? request.headers.get(proxyIpHeader)?.split(",").at(-1)?.trim()
    : undefined;

  return {
    ip: proxyIp || server?.requestIP(request)?.address || null,
    userAgent: request.headers.get("user-agent"),
  };
}
