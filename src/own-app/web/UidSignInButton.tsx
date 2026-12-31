export type UidSignInErrorCode =
  | "cancelled"
  | "google_cancelled"
  | "google_not_linked"
  | "google_alternate"
  | "expired"
  | "limited"
  | "failed";

export const UID_SIGN_IN_ERROR_MESSAGES: Record<UidSignInErrorCode, string> = {
  cancelled: "Cancelaste el acceso con usuario.id.",
  google_cancelled: "Cancelaste el acceso con Google.",
  google_not_linked:
    "Ya existe una cuenta con ese correo. Entra con tu cuenta de usuario.id y conecta Google desde Cuenta.",
  google_alternate:
    "Ese correo pertenece a otra cuenta. Entra con el correo principal o el usuario de esa cuenta.",
  expired: "Ese acceso ya no es válido. Vuelve a intentarlo.",
  limited: "Demasiados intentos desde tu conexión. Espera un momento.",
  failed: "No pudimos completar el acceso. Inténtalo de nuevo.",
};

export function parseUidSignInError(
  raw: unknown,
): UidSignInErrorCode | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  return Object.hasOwn(UID_SIGN_IN_ERROR_MESSAGES, raw)
    ? (raw as UidSignInErrorCode)
    : undefined;
}

export function validateSignInSearch(search: Record<string, unknown>): {
  error?: UidSignInErrorCode;
} {
  return { error: parseUidSignInError(search.error) };
}

export interface UidSignInButtonProps {
  create?: boolean;
}

export function UidSignInButton({ create = false }: UidSignInButtonProps) {
  if (create) {
    return (
      <a
        href="/api/auth/usuario-id?create=1"
        className="block w-full rounded-lg bg-accent px-4 py-2.5 text-center text-sm font-medium text-accent-ink transition hover:bg-accent-hover"
      >
        Crear cuenta en usuario.id
      </a>
    );
  }
  return (
    <a
      href="/api/auth/usuario-id"
      className="block w-full rounded-lg border border-border-strong px-4 py-2.5 text-center text-sm font-medium text-ink transition hover:bg-surface-subtle"
    >
      Continuar con tu cuenta de usuario.id
    </a>
  );
}
