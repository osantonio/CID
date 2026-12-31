# CID

Librería común de pantallas y utilidades de servidor para las aplicaciones del ecosistema con Bun, TypeScript y Tailwind CSS v4.

## Capas publicadas

| Capa | Para quién | Contiene | No debe entrar |
|---|---|---|---|
| 1. Pantallas comunes | Apps con pantallas (`UID`, `OID`) | `theme.css`, componentes React presentacionales puros (`cid/navbar`, `cid/footer`) y lógica de tema en navegador (`cid/theme`, `cid/use-theme`) | Sesión, router, llamadas al servidor ni módulos de `src/server` |
| 2. Servidor transversal (`cid/server/*`) | Todas las apps, incluida `AUID` (sin React) | Utilidades técnicas sobre APIs nativas de Bun y Node (`secret`, `client-context`, `env`, `session-cache`, `internal-logout`, `db`, `migrator`) | React, Elysia, piezas de la capa 1 ni reglas exclusivas de una sola app |

Las capas 1 y 2 no se importan entre sí. `react` y `tailwindcss` son `peerDependencies` opcionales para que las APIs puras instalen `CID` sin React.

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

### Barra de navegación (`cid/navbar`)

Exporta `Navbar`, `NavbarProps`, `NavbarUser`, `NavbarMenuItem` y `NavbarLinkProps`. Componente React presentacional puro controlado por propiedades (`siteName`, `status`, `user?`, `menuItems?`, `onSignOut?`, `onLocalSignOut?`, `renderLink?`), sin router ni lectura de sesión propios.

```tsx
import { Navbar } from "cid/navbar";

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

### Tema en navegador (`cid/theme`)

Exporta `ThemePreference`, `ResolvedTheme`, `parseThemePreference`, `resolveTheme` y `createThemeStore(appId)` (sin dependencia de React). Cada aplicación define un módulo corto con su identificador interno (`<id>-theme` y `<id>:theme-changed`):

```ts
import { createThemeStore } from "cid/theme";

export type { ThemePreference } from "cid/theme";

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

### Pie de página y hook de tema (`cid/footer` y `cid/use-theme`)

- `cid/footer`: exporta `Footer`, `FooterProps`, `FooterLink` y `FooterLinkProps`. Componente React presentacional puro con `siteName`, `notice?`, `links?`, `theme`, `onSelectTheme` y `renderLink?`. El selector de tema usa `<input type="radio">` nativos para navegación por teclado (Tab y flechas).
- `cid/use-theme`: exporta `useThemePreference(store)`, hook React que lee el tema guardado de un almacén de `cid/theme` y escucha sus eventos de cambio.

```tsx
import { Footer as CidFooter } from "cid/footer";
import { createThemeStore } from "cid/theme";
import { useThemePreference } from "cid/use-theme";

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

- `cid/server/secret`: `matchesSecret` (comparación SHA-256 en tiempo constante).
- `cid/server/client-context`: `readClientContext`, `ClientContext` y `ClientIpSource`.
- `cid/server/env`: `isProduction`, `getRequiredEnv`, `getRequiredPort` (`PORT` es obligatorio, sin valor por defecto), `getDatabaseUrl`, `parseHttpUrl`, `getClientIpHeader`, `getOptionalServiceKey` y `MIN_SERVICE_KEY_LENGTH`.
- `cid/server/session-cache`: `DEFAULT_SESSION_CACHE_TTL_MS` (`300_000`) y `hashCookieValue`.
- `cid/server/internal-logout`: `INTERNAL_LOGOUT_PATH`, `LOGOUT_SERVICE_KEY_HEADER`, `DEFAULT_LOGOUT_TIMEOUT_MS`, `sendInternalLogout` y `readInternalLogout`.
- `cid/server/db`: `DEFAULT_DB_CONNECTION_TIMEOUT_SECONDS` (`5`) y `createDbClient` (cliente PostgreSQL nativo `Bun.SQL` con tope de conexión de 5 segundos).
- `cid/server/migrator`: `runMigrations(db, migrationsDir)` y `MigrationResult` (aplica `.sql` ordenados en transacción y valida checksum SHA-256 en `schema_migrations`).

```ts
import { matchesSecret } from "cid/server/secret";
import { readClientContext } from "cid/server/client-context";
import { getRequiredPort } from "cid/server/env";
import { DEFAULT_SESSION_CACHE_TTL_MS, hashCookieValue } from "cid/server/session-cache";
import { sendInternalLogout, readInternalLogout } from "cid/server/internal-logout";
import { createDbClient } from "cid/server/db";
import { runMigrations } from "cid/server/migrator";
```

**Pruebas locales:** `bun test` requiere PostgreSQL local (puerto `5432`) para `tests/migrator.test.ts`, que crea y elimina una base temporal `cid_test_*` (se puede sobrescribir la conexión administrativa con `TEST_DATABASE_ADMIN_URL`).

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
