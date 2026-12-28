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

### 2.1. CID privado y módulos `cid/server/*`

- [ ] 2.1.1 Marcar `react` y `tailwindcss` como `peerDependenciesMeta` opcionales en `package.json`, pasar el repositorio de `CID` a privado en GitHub y verificar que Dokploy/Railpack descarga `github:osantonio/CID#v...` con `bun install` (`D-9.3`).
   - Verificación: `bun install` limpio en `AUID` (sin React ni Tailwind) y build real exitoso en Dokploy con el repositorio privado.
- [ ] 2.1.2 Añadir `cid/server/secret`, `cid/server/client-context`, `cid/server/env` y `cid/server/internal-logout` (más `DEFAULT_SESSION_CACHE_TTL_MS = 300_000` y `hashCookieValue`) con pruebas unitarias en `CID/tests/`, y publicar una nueva etiqueta para `AUID Plan 5.3.3`, `UID Plan 9.3.2` y `OID Plan 1.2.2` (`D-9.3`).
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde en `CID` y etiqueta nueva publicada en GitHub.
