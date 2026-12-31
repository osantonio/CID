# Proyecto — CID

## Documentos generales

- [Proyecto general](../docs/proyecto.md)
- [Decisiones](../docs/decisiones.md) (ámbito global: `D-9.1` a `D-9.10` en [`9-aspecto-comun.md`](../docs/decisiones/global/9-aspecto-comun.md))

## Qué es CID

Librería interna común para las aplicaciones del ecosistema (`AUID`, `UID`, `OID` y apps futuras), organizada en tres capas:

| Capa | Para quién | Contiene | No debe entrar |
|---|---|---|---|
| 1. Pantallas comunes | Apps con pantallas (`UID`, `OID`) | `theme.css` (`Inter Variable`, paleta claro/oscuro, colores de estado, acentos `accent-uid`/`accent-oid`), componentes React presentacionales puros (`cid/navbar`, `cid/footer`) y lógica de tema en navegador (`cid/theme`, `cid/use-theme`) | Sesión, router, llamadas al servidor ni módulos de `src/server` |
| 2. Servidor transversal (`cid/server/*`) | Todas las apps, incluida `AUID` | Utilidades técnicas puras sobre APIs de Bun y Node (`secret`, `client-context`, `env`, `session-cache`, `internal-logout`, `db`, `migrator`) (`D-9.4`) | React, Elysia, piezas de la capa 1 ni reglas de una sola app |
| 3. Kit de app propia (`cid/own-app/*`), prevista (`Plan CID 3.1.1` y `3.1.2`) | `OID` y futuras apps propias | Conector de servidor (`cid/own-app/server/*`) y piezas de frontend repetibles (`cid/own-app/web/*`) descritos en `Plan CID 3.1.1` y `3.1.2` | Lo exclusivo de una sola app |

## Alcance y reglas clave

- Las aplicaciones consumen `CID` fijando una etiqueta exacta de GitHub (`github:osantonio/CID#vX.Y.Z`) y no editan su contenido.
- No se mueven etiquetas publicadas; cada cambio de código sale con una versión nueva.
- **Dependencias entre capas:** las capas 1 y 2 no se usan entre sí. La capa 3 podrá usar ambas, y ninguna capa podrá usar la 3.
- `react` y `tailwindcss` son `peerDependencies` opcionales para que `AUID` (API pura) instale `CID` sin React (`tailwindcss@4.3.5` se mantiene en `devDependencies` para `bun run catalogo`, `D-9.4`).
- El repositorio **permanece público** en GitHub (`D-9.4`, porque Bun `1.5.0` no autentica descargas `github:`/`git+https://` en repos privados); en ninguna capa entran claves, tokens, datos privados ni URLs internas.
- Los componentes UI en `src/` se mantienen puros (sin router, sesión ni acceso a `window` en render) y los módulos de `src/server/` no dependen de frameworks HTTP como `elysia`.
- **Aislamiento de `@source` en `theme.css`:** `theme.css` lee todo `./src` menos `./src/server` (`@source "./src";` y `@source not "./src/server";`). Cada carpeta nueva de servidor (por ejemplo, `src/own-app/server` en `Plan CID 3.1.1`) debe añadir su propio `@source not` en `theme.css` y su caso en `tests/theme-css.test.ts`.
- **Protección de pruebas en la capa 2:** cada módulo de servidor debe tener una prueba que lo importe. Como `react` y `elysia` no están instalados en `CID`, `bun test` falla si entran en la capa 2; no añadirlos a `devDependencies` sin introducir otra protección equivalente.
