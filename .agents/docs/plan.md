# Plan

## 1. Tema y componentes comunes (UI)

### 1.1. Tema CSS y Navbar

- [x] 1.1.1 Publicar `theme.css` con tipografía `Inter Variable`, paleta claro/oscuro, colores de estado y acentos `accent-uid` / `accent-oid` (`D-9.1`).
   - Verificación: etiqueta `v1.0.0` publicada y consumida en `UID` y `OID` con aislamiento de acento.
   - Verificado: commit `603078b` (`v1.0.0`, 2026-12-25), verificado en `UID Plan 8.1.3` y `OID Plan 1.1.7`.
- [x] 1.1.2 Publicar el componente `<Navbar />` compartido (`cid/navbar`) y ajustar tokens fijos y contraste (`D-9.2`).
   - Verificación: etiquetas `v1.1.0` a `v1.2.1` publicadas y `<Navbar />` adoptado en `UID` y `OID`.
   - Verificado: commits `5ce121a` (`v1.1.0`), `f41ed25` (`v1.2.0`) y `edf51fc` (`v1.2.1`, 2026-12-27), verificado en `OID Plan 1.1.9`.

## 2. Utilidades compartidas de servidor

### 2.1. Peers opcionales y módulos `cid/server/*` (`D-9.4`)

- [x] 2.1.1 Marcar `react` y `tailwindcss` como `peerDependenciesMeta` opcionales en `package.json`, mantener `CID` público en GitHub (`D-9.4`, sustituyendo a `D-9.3`), publicar la etiqueta `v1.2.2` y verificar `bun install` limpio desde `github:osantonio/CID#v1.2.2` y en Dokploy/Railpack (`UID`).
   - Verificación: `bun install` limpio sin errores ni avisos en un consumidor sin React (`node_modules/react` ausente; se acepta `tailwindcss@4.3.5` por `devDependencies` de `catalogo`, sin subdependencias ni carga en runtime), etiqueta `v1.2.2` publicada en `osantonio/CID` y build real exitoso en Dokploy (`UID`).
   - Verificado (2026-12-28): commits `e413458` (`v1.2.2`) y `563862d` de `UID`. `bun install` de `github:osantonio/CID#v1.2.2` en un consumidor limpio con caché vacía → exit `0`, sin avisos, sin `react` ni `tailwindcss` (con `v1.2.1` instala los dos); `UID` con `bunx tsc --noEmit` en 0 errores y `bun test` con 318 pruebas en verde; build de `UID` en Dokploy completado con `v1.2.2`, y `/health`, la portada, su CSS y su JS en `200`.
- [x] 2.1.2 Añadir `cid/server/secret`, `cid/server/client-context`, `cid/server/env`, `cid/server/session-cache` (`DEFAULT_SESSION_CACHE_TTL_MS = 300_000` y `hashCookieValue`) y `cid/server/internal-logout`, junto con `tsconfig.json`, `@source not "./src/server";` en `theme.css` y pruebas unitarias y de CSS en `CID/tests/`, y publicar `v1.3.0` para `AUID Plan 5.3.3`, `UID Plan 9.3.2` y `OID Plan 1.2.2` (`D-9.4`).
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde (incluyendo la prueba de aislamiento de CSS en `src/server`), instalación limpia de `v1.3.0` sin React con los cinco módulos importables y etiqueta `v1.3.0` publicada en GitHub.
   - Verificado (2026-12-28): commit `826159a` (`v1.3.0`). `bunx tsc --noEmit` → 0 errores; `bun test` → 30 pruebas en verde, y la de CSS falla sin `@source not`; `bun install` de `github:osantonio/CID#v1.3.0` en un consumidor limpio con caché vacía → exit `0`, sin avisos ni `react`, con los cinco módulos importados y ejecutados.
   - Decisiones: `D-9.5` (caché de sesión en su módulo), `D-9.6` (variables de entorno técnicas) y `D-6.6` (reintento del aviso de cierre de sesión).
