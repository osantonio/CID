# Proyecto — CID

## Documentos generales

- [Proyecto general](../docs/proyecto.md)
- [Decisiones](../docs/decisiones.md) (ámbito global: `D-9.1` a `D-9.14` en [`9-aspecto-comun.md`](../docs/decisiones/global/9-aspecto-comun.md))
- [Reglas de la librería](../rules/51-reglas-de-la-libreria.md): qué entra, capas, carpetas, nombres públicos y versiones.

## Qué es CID

Librería interna común para las aplicaciones del ecosistema (`AUID`, `UID`, `OID` y apps futuras), organizada en tres capas:

| Capa | Para quién | Contiene | No debe entrar |
|---|---|---|---|
| 1. Pantallas comunes (`cid/ui/*`) | Apps con pantallas (`UID`, `OID`) | `theme.css` (`Inter Variable`, paleta claro/oscuro, colores de estado, acentos `accent-uid`/`accent-oid`), componentes React presentacionales puros (`cid/ui/navbar`, `cid/ui/footer`) y lógica de tema en navegador (`cid/ui/theme-store`, `cid/ui/use-theme-preference`) | Sesión, router, llamadas al servidor ni módulos de `src/server` |
| 2. Servidor transversal (`cid/server/*`) | Todas las apps, incluida `AUID` | Utilidades técnicas puras sobre APIs de Bun y Node (`secret-comparison`, `request-client-info`, `env`, `session-cache-key`, `cross-app-sign-out`, `database`, `database-migrator`, `file-format`, `openrouter`) (`D-9.4`, `D-9.14`) | React, Elysia, piezas de la capa 1 ni reglas de una sola app |
| 3. Kit de app propia (`cid/own-app/*`) | `OID` y futuras apps propias | Conector de servidor con rutas de Elysia (`cid/own-app/server/*`, publicado) y piezas de frontend repetibles (`cid/own-app/web/*`, publicado) | Lo exclusivo de una sola app |

## Alcance y reglas clave

- Las aplicaciones consumen `CID` fijando una etiqueta exacta de GitHub (`github:osantonio/CID#vX.Y.Z`) y no editan su contenido.
- No se mueven etiquetas publicadas; cada cambio de código sale con una versión nueva.
- **Dependencias entre capas:** las capas 1 y 2 no se usan entre sí. La capa 3 puede usar ambas, y ninguna capa puede usar la 3.
- `react`, `tailwindcss` y `elysia` son `peerDependencies` opcionales: `AUID` (API pura) instala `CID` sin React ni Elysia, y `elysia` se usa únicamente en `cid/own-app/server/*` (`D-9.4`).
- El repositorio **permanece público** en GitHub (`D-9.4`, porque Bun `1.5.0` no autentica descargas `github:`/`git+https://` en repos privados); en ninguna capa entran claves, tokens, datos privados ni URLs internas.
- Los componentes UI en `src/ui/` se mantienen puros (sin router, sesión ni acceso a `window` en render), los módulos de `src/own-app/web/` no pueden importar nada de servidor (`src/server`, `src/own-app/server`, `elysia`) ni un router, y los módulos de `src/server/` no dependen de frameworks HTTP como `elysia`.
- **Aislamiento de `@source` en `theme.css`:** `theme.css` lee todo `./src` menos `./src/server` y `./src/own-app/server` (`@source "./src";`, `@source not "./src/server";` y `@source not "./src/own-app/server";`). Cada carpeta nueva de servidor debe añadir su propio `@source not` en `theme.css` y su caso en `tests/ui/theme-css.test.ts`.
- **Protección de pruebas en las tres capas:** `tests/layers.test.ts` inspecciona todos los archivos `.ts` y `.tsx` de `src/` con `Bun.Transpiler.scanImports` (cada uno con su `loader`), exige que todo código viva en una de las cuatro carpetas de capa (`src/ui/`, `src/server/`, `src/own-app/server/`, `src/own-app/web/`) y comprueba que cada importación relativa o externa cumpla la tabla del `Art. 51.2.1`.
