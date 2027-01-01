# CID

Librería común de pantallas, utilidades de servidor y kit para apps propias con Bun, TypeScript y Tailwind CSS v4.

## Capas publicadas

| Capa | Para quién | Contiene | No debe entrar |
|---|---|---|---|
| 1. Pantallas comunes (`cid/ui/*`) | Apps con pantallas (`UID`, `OID`) | `theme.css`, componentes React presentacionales puros (`cid/ui/navbar`, `cid/ui/footer`) y lógica de tema en navegador (`cid/ui/theme-store`, `cid/ui/use-theme-preference`) | Sesión, router, llamadas al servidor ni módulos de `src/server` |
| 2. Servidor transversal (`cid/server/*`) | Todas las apps, incluida `AUID` (sin React ni Elysia) | Utilidades técnicas sobre APIs nativas de Bun y Node (`secret-comparison`, `request-client-info`, `env`, `session-cache-key`, `cross-app-sign-out`, `database`, `database-migrator`, `file-format`, `openrouter`) | React, Elysia, piezas de la capa 1 ni reglas exclusivas de una sola app |
| 3. Kit de app propia (`cid/own-app/*`) | `OID` y futuras apps propias con dominio aparte | Conector de servidor con rutas de Elysia (`cid/own-app/server/*`) y piezas de pantalla (`cid/own-app/web/*`: botones de entrada, tema de cuenta, modal y estado de salida, revalidación al volver a la pestaña) | Lo exclusivo de una sola app |

Las capas 1 y 2 no se importan entre sí. La capa 3 puede usar ambas, y ninguna capa puede usar la 3. `react`, `tailwindcss` y `elysia` son `peerDependencies` opcionales: las APIs puras instalan `CID` sin React ni Elysia, y `elysia` se usa únicamente en `cid/own-app/server/*`.

## Instalación

Instala el paquete fijando una etiqueta de versión exacta en `package.json` (sustituye `vX.Y.Z` por la etiqueta que quieras usar):

```json
{
  "dependencies": {
    "cid": "github:osantonio/CID#vX.Y.Z"
  }
}
```

Luego ejecuta `bun install`.

## Capa 1: Pantallas comunes

### Tema CSS y acentos (`cid/theme.css`)

Incluye la tipografía `Inter Variable`, paleta de grises en modo claro y oscuro, colores de estado (`info`, `success`, `warning`, `error`) y acentos por aplicación (`accent-uid`, `accent-oid`).

1. Carga la hoja de estilos en el HTML de entrada de la aplicación:

```html
<html lang="es" class="accent-uid">
  <head>
    <link rel="stylesheet" href="cid/theme.css" />
  </head>
</html>
```

2. Elige la clase de acento correspondiente en `<html>` (`accent-uid` o `accent-oid`). El modo oscuro se activa añadiendo la clase `dark` a `<html>`.

### Barra de navegación (`cid/ui/navbar`)

Exporta `Navbar`, `NavbarProps`, `NavbarUser`, `NavbarMenuItem` y `NavbarLinkProps`. Componente React presentacional puro controlado por propiedades (`siteName`, `status`, `user?`, `menuItems?`, `onSignOut?`, `onLocalSignOut?`, `renderLink?`), sin router ni lectura de sesión propios.

```tsx
import { Navbar } from "cid/ui/navbar";

export function AppNavbar() {
  return (
    <Navbar
      siteName="usuario.id"
      status="anonymous"
      signInHref="/sign-in"
      signUpHref="/sign-up"
    />
  );
}
```

### Tema en navegador (`cid/ui/theme-store`)

Exporta `ThemePreference`, `ResolvedTheme`, `parseThemePreference`, `resolveTheme` y `createThemeStore(appId)` (sin dependencia de React). Cada aplicación define un módulo corto con su identificador interno (`<id>-theme` y `<id>:theme-changed`):

```ts
import { createThemeStore } from "cid/ui/theme-store";

export type { ThemePreference } from "cid/ui/theme-store";

export const themeStore = createThemeStore("uid");

export const {
  storageKey: THEME_STORAGE_KEY,
  changedEvent: THEME_CHANGED_EVENT,
  getStoredTheme,
  applyTheme,
  initThemeListener,
} = themeStore;
```

El script en línea de `index.html` que aplica el tema antes del primer pintado debe leer la misma clave `<id>-theme` de `localStorage`.

### Pie de página y hook de tema (`cid/ui/footer` y `cid/ui/use-theme-preference`)

- `cid/ui/footer`: exporta `Footer`, `FooterProps`, `FooterLink` y `FooterLinkProps`. Componente React presentacional puro con `siteName`, `notice?`, `links?`, `theme`, `onSelectTheme` y `renderLink?`. El selector de tema usa `<input type="radio">` nativos para navegación por teclado (Tab y flechas).
- `cid/ui/use-theme-preference`: exporta `useThemePreference(store)`, hook React que lee el tema guardado de un almacén de `cid/ui/theme-store` y escucha sus eventos de cambio.

```tsx
import { Footer as CidFooter } from "cid/ui/footer";
import { createThemeStore } from "cid/ui/theme-store";
import { useThemePreference } from "cid/ui/use-theme-preference";

const themeStore = createThemeStore("uid");

export function AppFooter() {
  const theme = useThemePreference(themeStore);

  return (
    <CidFooter
      siteName="usuario.id"
      links={[{ label: "Política de datos", href: "/data-policy" }]}
      theme={theme}
      onSelectTheme={(next) => themeStore.applyTheme(next)}
    />
  );
}
```

## Capa 2: Servidor transversal (`cid/server/*`)

Módulos TypeScript puros sobre APIs nativas de Bun y Node, sin dependencias de frameworks HTTP ni de React:

- `cid/server/secret-comparison`: `matchesSecret` (comparación SHA-256 en tiempo constante).
- `cid/server/request-client-info`: `readClientContext`, `ClientContext` y `ClientIpSource`.
- `cid/server/env`: `isProduction`, `getRequiredEnv`, `getRequiredPort` (`PORT` es obligatorio, sin valor por defecto), `getDatabaseUrl`, `parseHttpUrl`, `getClientIpHeader`, `getOptionalServiceKey` y `MIN_SERVICE_KEY_LENGTH`.
- `cid/server/session-cache-key`: `DEFAULT_SESSION_CACHE_TTL_MS` (`300_000`) y `hashCookieValue`.
- `cid/server/cross-app-sign-out`: `INTERNAL_LOGOUT_PATH`, `LOGOUT_SERVICE_KEY_HEADER`, `DEFAULT_LOGOUT_TIMEOUT_MS`, `sendInternalLogout` y `readInternalLogout`.
- `cid/server/database`: `DEFAULT_DB_CONNECTION_TIMEOUT_SECONDS` (`5`) y `createDbClient` (cliente PostgreSQL nativo `Bun.SQL` con tope de conexión de 5 segundos).
- `cid/server/database-migrator`: `runMigrations(db, migrationsDir)` y `MigrationResult` (aplica `.sql` ordenados en transacción y valida checksum SHA-256 en `schema_migrations`).
- `cid/server/file-format`: `detectFileFormat(bytes)` y `FileFormat` (reconoce PDF, JPEG, PNG y WebP inspeccionando sus primeros bytes).
- `cid/server/openrouter`: `requestOpenRouter`, `DEFAULT_OPENROUTER_TIMEOUT_MS` (`10_000`) y tipos `OpenRouterRequest`, `OpenRouterResult`, `OpenRouterFailureReason`, `OpenRouterReasoningEffort` y `OpenRouterResponseSchema` (petición estructurada a OpenRouter sin reintentos y con ZDR + `data_collection: "deny"` + proveedor único por defecto).

```ts
import { matchesSecret } from "cid/server/secret-comparison";
import { readClientContext } from "cid/server/request-client-info";
import { getRequiredPort } from "cid/server/env";
import { DEFAULT_SESSION_CACHE_TTL_MS, hashCookieValue } from "cid/server/session-cache-key";
import { sendInternalLogout, readInternalLogout } from "cid/server/cross-app-sign-out";
import { createDbClient } from "cid/server/database";
import { runMigrations } from "cid/server/database-migrator";
import { detectFileFormat } from "cid/server/file-format";
import { requestOpenRouter } from "cid/server/openrouter";
```

Ejemplo con `cid/server/openrouter` y `cid/server/file-format` (cada app entrega su clave `apiKey`, valida `result.data` antes de usarlo porque es `unknown`, y registra `reason`, `status` y `durationMs` ya que el conector no escribe en el registro):

```ts
import { detectFileFormat } from "cid/server/file-format";
import { requestOpenRouter } from "cid/server/openrouter";

export async function extractDocument(apiKey: string, fileBytes: Uint8Array) {
  if (!detectFileFormat(fileBytes)) {
    return null;
  }

  const result = await requestOpenRouter({
    apiKey,
    model: "anthropic/claude-haiku-5.5",
    provider: "google-vertex/global",
    instructions: "Extrae los campos del documento en JSON.",
    prompt: "Lee el documento adjunto.",
    files: [fileBytes],
    responseSchema: {
      name: "document_fields",
      schema: {
        type: "object",
        properties: { title: { type: "string" } },
        required: ["title"],
        additionalProperties: false,
      },
    },
    maxOutputTokens: 256,
  });

  if (!result.ok) {
    // La app registra result.reason, result.status y result.durationMs
    return null;
  }

  // Validar result.data (unknown) antes de usarlo
  return result.data;
}
```

## Capa 3: Kit de servidor para apps propias (`cid/own-app/server/*`)

Reúne las piezas de servidor compartidas por apps propias con dominio aparte (`OID` y apps futuras). Usa `elysia` como dependencia opcional y parametriza cookies (`<id>_session`, `<id>_flow`, con `__Host-` en producción), cabecera de borrado (`x-<id>-service-key`) y prefijo de registro (`[<ID>]`) mediante `appId`.

Módulos publicados:

- `cid/own-app/server/own-app-dependencies`: `OwnAppDeps` y `logTag`.
- `cid/own-app/server/service-request`: `requestService`, `ServiceUnavailableError`, `ServiceJsonResponse`, `ServiceRequestParams` y `ServiceName`.
- `cid/own-app/server/auid-client`: `createAuidClient`, `DEFAULT_AUID_READ_TIMEOUT_MS`, `DEFAULT_AUID_ACTION_TIMEOUT_MS`, `AuidClient` y `AuidClientOptions`.
- `cid/own-app/server/uid-client`: `createUidClient`, `isThemePreference`, `DEFAULT_UID_READ_TIMEOUT_MS`, `DEFAULT_UID_ACTION_TIMEOUT_MS` y tipos de perfil/responsable.
- `cid/own-app/server/session-cookie`: `getAuidCookieName`, `getSessionCookieName`, `readSessionCookie`, `readOwnSessionCookie`, `formatAuidCookieHeader`, `setSessionCookie`, `clearSessionCookie` y `ParsedSessionCookie`.
- `cid/own-app/server/session-cache`: `createSessionCache`, `DEFAULT_SESSION_CACHE_MAX_ENTRIES` y tipos de caché de sesión.
- `cid/own-app/server/resolve-session`: `resolveSession` y `ResolvedSession`.
- `cid/own-app/server/auth-error-messages`: `AuthErrorResponse`, `INVALID_CONTENT_TYPE_ERROR`, `INVALID_ORIGIN_ERROR`, `SERVICE_UNAVAILABLE_ERROR` y `SIGN_OUT_FAILED_ERROR`.
- `cid/own-app/server/http-responses`: `isJsonContentType`, `jsonResponse` y `errorResponse`.
- `cid/own-app/server/request-origin`: `isExpectedOrigin`.
- `cid/own-app/server/session-routes`: `createAuthRoutes` (`/api/auth/session`, `/api/auth/sign-out`).
- `cid/own-app/server/uid-sign-in-routes`: `createUidSignInRoutes` y `UidSignInRoutesDeps` (`/api/auth/usuario-id`, `/api/auth/usuario-id/callback`).
- `cid/own-app/server/theme-routes`: `createThemeRoutes` (`/api/theme`).
- `cid/own-app/server/cross-app-sign-out-routes`: `createInternalLogoutRoutes` y `InternalLogoutRoutesDeps` (`/api/internal/auth/logout`).
- `cid/own-app/server/account-deletion-routes`: `createDeletionRoutes` y `DeletionRoutesDeps` (`/internal/account-deletion`).

```ts
import { Elysia } from "elysia";
import { createDeletionRoutes } from "cid/own-app/server/account-deletion-routes";
import { createInternalLogoutRoutes } from "cid/own-app/server/cross-app-sign-out-routes";
import type { OwnAppDeps } from "cid/own-app/server/own-app-dependencies";
import { createSessionCache } from "cid/own-app/server/session-cache";
import { createAuthRoutes } from "cid/own-app/server/session-routes";
import { createThemeRoutes } from "cid/own-app/server/theme-routes";
import { createUidSignInRoutes } from "cid/own-app/server/uid-sign-in-routes";

const sessionCache = createSessionCache();
const authDeps: OwnAppDeps = {
  appId: "demo",
  auidOptions: {
    auidUrl: "https://auth.example.test",
    clientId: "demo-client",
    clientSecret: "demo-secret",
  },
  uidOptions: {
    uidUrl: "https://uid.example.test",
    clientIpHeader: null,
  },
  clientIpHeader: null,
  sessionCache,
};

export const app = new Elysia()
  .use(createAuthRoutes(authDeps))
  .use(createUidSignInRoutes({ ...authDeps, publicBaseUrl: "https://demo.example.test" }))
  .use(createThemeRoutes(authDeps))
  .use(createInternalLogoutRoutes({ sessionCache, logoutServiceKey: null }))
  .use(
    createDeletionRoutes({
      appId: "demo",
      sessionCache,
      serviceKey: null,
      deleteAccountData: async () => {},
    }),
  );
```

### Cómo personalizar las rutas en una app propia

- **Añadir rutas propias:** encadena tus rutas o grupos `.use(...)` sobre la instancia de Elysia.
- **Sustituir una ruta puntual:** declara la misma ruta **después** del grupo correspondiente para sobrescribirla.
- **Omitir un grupo entero:** no conectes ese grupo y reutiliza `resolveSession` de `cid/own-app/server/resolve-session` junto con los clientes de AUID/UID.
- **Aplicar una regla previa:** registra el hook o guardia en tu app **antes** de `.use(...)` del grupo.
- **Aviso:** si sustituyes el grupo de entrada (`createUidSignInRoutes`), dejas de recibir automáticamente sus correcciones y mejoras futuras en `CID`.

### Piezas de pantalla para apps propias (`cid/own-app/web/*`)

Componentes y utilidades de navegador sin dependencia de router ni código de servidor. Esperan que la app publique las rutas de `cid/own-app/server/*` (`/api/auth/session`, `/api/auth/sign-out`, `/api/auth/usuario-id`, `/api/theme`) y la página `/sign-in`.

- `cid/own-app/web/session-api`: `fetchSession`, `signOut`, `shouldInvalidateSessionOnFocus` y tipos `AuthUser`, `SessionState`, `SignOutScope`, `SignOutResult`.
- `cid/own-app/web/GoogleSignInButton`: botón «Continuar con Google».
- `cid/own-app/web/UidSignInButton`: botón «Continuar con tu cuenta de usuario.id» / «Crear cuenta en usuario.id», `UID_SIGN_IN_ERROR_MESSAGES`, `parseUidSignInError` y `validateSignInSearch`.
- `cid/own-app/web/account-theme`: `useAccountTheme(themeStore, userId)` y `saveAccountTheme(theme)`.
- `cid/own-app/web/LocalSignOutDialog`: modal `<dialog>` de confirmación «Salir solo de …» (`LocalSignOutDialogProps`).
- `cid/own-app/web/use-sign-out`: `useSignOut(onSignedOut)` para coordinar las dos salidas sin depender del router.
- `cid/own-app/web/check-session-on-focus`: `watchSessionOnFocus({ getSession, onSessionChanged })` y `FOCUS_REVALIDATION_MIN_INTERVAL_MS` (`5_000`).

```ts
import { useAccountTheme } from "cid/own-app/web/account-theme";
import { watchSessionOnFocus } from "cid/own-app/web/check-session-on-focus";
import type { SessionState } from "cid/own-app/web/session-api";
import { useSignOut } from "cid/own-app/web/use-sign-out";
import { createThemeStore } from "cid/ui/theme-store";

const themeStore = createThemeStore("demo");

export function useDemoAccount(userId: string | null, invalidate: () => Promise<void>) {
  const avatarUrl = useAccountTheme(themeStore, userId);
  const signOutState = useSignOut(invalidate);
  return { avatarUrl, signOutState };
}

export function startFocusWatch(
  getSession: () => SessionState | undefined,
  invalidate: () => Promise<void>,
) {
  return watchSessionOnFocus({ getSession, onSessionChanged: invalidate });
}
```

**Pruebas locales:** `bun test` requiere PostgreSQL local (puerto `5432`) para `tests/server/database/database-migrator.test.ts`, que crea y elimina una base temporal `cid_test_*` (se puede sobrescribir la conexión administrativa con `TEST_DATABASE_ADMIN_URL`).

**Aviso:** CID es público en GitHub (`D-9.4`). No agregues claves, tokens, datos privados ni direcciones internas en ninguno de sus módulos.

## Catálogo local

Para revisar los colores, textos, acentos y modos en el navegador:

```bash
bun install
bun run catalogo
```

## Publicar una versión nueva

1. Actualiza el campo `"version"` en `package.json` y guarda los cambios en `master`.
2. Crea una etiqueta nueva (`git tag vX.Y.Z`) y súbela junto con `master` (`git push origin master --tags`).
3. En cada aplicación que use CID, actualiza la etiqueta en `package.json` y ejecuta `bun install`.

Un cambio solo de documentación no necesita versión ni etiqueta nueva.

## Advertencias importantes

- **No muevas etiquetas publicadas:** cada cambio de código debe publicarse con una versión y una etiqueta nuevas.
- **Escaneo de Tailwind en archivos versionados:** Tailwind lee todos los archivos de la aplicación que Git no ignora, incluidas las pruebas y la documentación versionada. Si un archivo nombra la clase de acento de otra aplicación, ese acento se incluirá en la hoja CSS generada.
