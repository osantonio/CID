# Plan

## 1. Tema y componentes comunes (UI)

### 1.1. Tema CSS y Navbar

- [x] 1.1.1 Publicar `theme.css` con tipografía `Inter Variable`, paleta claro/oscuro, colores de estado y acentos `accent-uid` / `accent-oid` (`D-9.1`).
   - Verificación: etiqueta `v1.0.0` publicada y consumida en `UID` y `OID` con aislamiento de acento.
   - Verificado: commit `603078b` (`v1.0.0`, 2026-12-25), verificado en `UID Plan 8.1.3` y `OID Plan 1.1.7`.
- [x] 1.1.2 Publicar el componente `<Navbar />` compartido (`cid/navbar`) y ajustar tokens fijos y contraste (`D-9.2`).
   - Verificación: etiquetas `v1.1.0` a `v1.2.1` publicadas y `<Navbar />` adoptado en `UID` y `OID`.
   - Verificado: commits `5ce121a` (`v1.1.0`), `f41ed25` (`v1.2.0`) y `edf51fc` (`v1.2.1`, 2026-12-27), verificado en `OID Plan 1.1.9`.

### 1.2. Tema en navegador y pie compartido

- [x] 1.2.1 Extraer la lógica de tema en navegador (`cid/theme`: `light`/`dark`/`system`, `localStorage`, `prefers-color-scheme` y clase `dark`), hoy duplicada con 12 líneas de diferencia entre `UID` y `OID`, con pruebas unitarias y adopción en `UID` y `OID`.
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde en `CID`, `UID` y `OID`, y cambio de tema claro/oscuro/sistema verificado en navegador en ambas apps.
   - Verificado el 2026-12-31 (CID `bc495fc`, etiqueta `v1.5.0`; UID `aadcba4`; OID `7085503`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores en las tres), `bun test` en CID (`33 pass, 0 fail`), UID (`320 pass, 0 fail`) y OID (`102 pass, 0 fail`), y en navegador, en ambas apps, los tres modos, el cambio del dispositivo sin recargar y, con sesión, el tema compartido entre UID y OID. Desplegado en `app1` y `app2`, con `/health` en `200` (`D-9.7`).
- [x] 1.2.2 Extraer `<Footer />` y el selector segmentado de tema (`cid/footer`, componente React puro por props, mismo patrón que `<Navbar />`), hoy duplicados entre `UID` y `OID`, y adoptarlos en ambas apps.
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde (incluyendo aislamiento de acento CSS) y pie idéntico al actual en escritorio y móvil, claro y oscuro, en `UID` y `OID`.
   - Verificado el 2026-12-31 (CID `d328dbb`, etiqueta `v1.6.0`; UID `115404b`; OID `9d74a37`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores en las tres), `bun test` en CID (`33 pass, 0 fail`), UID (`321 pass, 0 fail`, con el aislamiento del acento) y OID (`103 pass, 0 fail`), y en navegador, en ambas apps, medidas y estilos del pie iguales a los anteriores a 1280 y 375, en claro y oscuro, y selector manejable con el teclado. Desplegado en `app1` y `app2`, con `/health` en `200` (`D-9.8`).

## 2. Utilidades compartidas de servidor

### 2.1. Peers opcionales y módulos `cid/server/*` (`D-9.4`)

- [x] 2.1.1 Marcar `react` y `tailwindcss` como `peerDependenciesMeta` opcionales en `package.json`, mantener `CID` público en GitHub (`D-9.4`, sustituyendo a `D-9.3`), publicar la etiqueta `v1.2.2` y verificar `bun install` limpio desde `github:osantonio/CID#v1.2.2` y en Dokploy/Railpack (`UID`).
   - Verificación: `bun install` limpio sin errores ni avisos en un consumidor sin React (`node_modules/react` ausente; se acepta `tailwindcss@4.3.5` por `devDependencies` de `catalogo`, sin subdependencias ni carga en runtime), etiqueta `v1.2.2` publicada en `osantonio/CID` y build real exitoso en Dokploy (`UID`).
   - Verificado (2026-12-28): commits `e413458` (`v1.2.2`) y `563862d` de `UID`. `bun install` de `github:osantonio/CID#v1.2.2` en un consumidor limpio con caché vacía → exit `0`, sin avisos, sin `react` ni `tailwindcss` (con `v1.2.1` instala los dos); `UID` con `bunx tsc --noEmit` en 0 errores y `bun test` con 318 pruebas en verde; build de `UID` en Dokploy completado con `v1.2.2`, y `/health`, la portada, su CSS y su JS en `200`.
- [x] 2.1.2 Añadir `cid/server/secret`, `cid/server/client-context`, `cid/server/env`, `cid/server/session-cache` (`DEFAULT_SESSION_CACHE_TTL_MS = 300_000` y `hashCookieValue`) y `cid/server/internal-logout`, junto con `tsconfig.json`, `@source not "./src/server";` en `theme.css` y pruebas unitarias y de CSS en `CID/tests/`, y publicar `v1.3.0` para `AUID Plan 5.3.3`, `UID Plan 9.3.2` y `OID Plan 1.2.2` (`D-9.4`).
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde (incluyendo la prueba de aislamiento de CSS en `src/server`), instalación limpia de `v1.3.0` sin React con los cinco módulos importables y etiqueta `v1.3.0` publicada en GitHub.
   - Verificado (2026-12-28): commit `826159a` (`v1.3.0`). `bunx tsc --noEmit` → 0 errores; `bun test` → 30 pruebas en verde, y la de CSS falla sin `@source not`; `bun install` de `github:osantonio/CID#v1.3.0` en un consumidor limpio con caché vacía → exit `0`, sin avisos ni `react`, con los cinco módulos importados y ejecutados.
   - Decisiones: `D-9.5` (caché de sesión en su módulo), `D-9.6` (variables de entorno técnicas) y `D-6.6` (reintento del aviso de cierre de sesión).

### 2.2. Migrador SQL y documentación por capas

- [x] 2.2.1 Extraer el migrador SQL (`cid/server/migrator`, hoy copia exacta de 84 líneas con 0 diferencias entre `UID` y `OID`, y helper opcional `cid/server/db`), con pruebas unitarias y adopción en `UID` y `OID`.
   - Verificación: `bunx tsc --noEmit` (0 errores), `bun test` en verde en `CID`, `UID` y `OID` (repetir migración sin error y rechazar migración alterada), y cero copias locales del migrador en `UID` ni `OID`.
   - Verificado el 2026-12-31 (CID `bf4a322`, etiqueta `v1.7.0`; UID `9bb93e1`; OID `f040d30`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores en las tres), `bun test` en CID (`36 pass, 0 fail`), UID (`319 pass, 0 fail`) y OID (`101 pass, 0 fail`), y `bun run migrate`, que omite todas las ya aplicadas (8 en UID y 3 en OID). Desplegado en `app1` y `app2`, con las migraciones omitidas en sus registros y `/health` en `200` (`D-9.9`).
- [x] 2.2.2 Documentar en `CID/README.md` las dos capas publicadas y en `CID/.agents/docs/proyecto.md` las tres, con la 3 como prevista, sus reglas de dependencias y el aislamiento de `@source`.
   - Verificación: el `README.md` nombra todos los sub-exports de `package.json` y ninguno más; `proyecto.md` describe las tres capas y qué no entra en cada una; la prueba de aislamiento de CSS sigue en verde.
   - Verificado el 2026-12-31 (CID `06a5c3e`, solo documentación, sin etiqueta; auditoría 1 sin errores ni observaciones): los 12 sub-exports de `package.json` están en el `README.md` y ninguno más; `proyecto.md` describe las tres capas; los ejemplos del `README.md` pasan `bunx tsc --noEmit`; y `bun test` en verde (`36 pass, 0 fail`), con la prueba de aislamiento de CSS, que falla sin `@source not` (`D-9.10`).

### 2.3. CID preparada para crecer y conector de IA

- [x] 2.3.1 Ordenar `src/` y `tests/` en carpetas por función, cambiar los 18 nombres públicos que no dicen qué contienen y vigilar las tres capas con una prueba, según el capítulo 51 y `D-9.13`, sin cambiar el comportamiento. Sale como `v2.0.0`.
   - Verificación: `bunx tsc --noEmit` (0 errores); `bun test` en verde, con la prueba de capas, que falla si una capa usa lo que no debe; los 34 nombres públicos apuntan a un archivo, están en el `README.md` y no queda ninguno anterior; CSS generado igual al de `v1.9.0`; e instalación limpia de `v2.0.0` sin React ni Elysia. Cada app se adapta en su propio plan: `Plan OID 1.2.5`, `Plan UID 9.3.5` y `Plan AUID 5.3.5`.
   - Verificado el 2027-01-01 (CID `7a7edd0`, etiqueta `v2.0.0`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores); `bun test` (`67 pass, 0 fail`), con la prueba de capas detectando 8 infracciones temporales; los 34 nombres públicos apuntan a un archivo y coinciden con el `README.md`, sin ninguno anterior; las 33 piezas de código compilan a lo mismo que en `v1.9.0` y el CSS es idéntico; e instalación limpia de `github:osantonio/CID#v2.0.0` sin React ni Elysia, con las 7 piezas de `cid/server/*` importables (`D-9.13`).
- [x] 2.3.2 Publicar `cid/server/openrouter`, el conector común con OpenRouter (`D-9.14`), y `cid/server/file-format`, que reconoce PDF, JPG, PNG y WebP por su contenido, en `v2.1.0`. El conector envía texto, imágenes o PDF, pide una respuesta con campos fijos, corta a los 10 segundos salvo que la app indique otro tope, no reintenta y exige por defecto proveedores que no conservan lo enviado. Va después del 2.3.1.
   - Verificación: `bunx tsc --noEmit` (0 errores); `bun test` en verde con respuestas simuladas, validando que la petición exige «sin retención» y un solo proveedor, que se corta al pasar el tope, que un error se detecta también cuando llega con `200`, que un archivo con la extensión cambiada se rechaza sin enviarlo, y que nada de lo enviado, lo recibido ni la clave sale en los errores o registros; tres peticiones reales con documentos inventados; e instalación limpia de `v2.1.0` sin React ni Elysia.
   - Verificado el 2027-01-01 (CID `adc7304`, etiqueta `v2.1.0`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores); `bun test` (`76 pass, 0 fail`); redirección, espera, cuerpo a medias y conexión cortada contra un servidor local, sin reintentos ni fugas; instalación limpia de `github:osantonio/CID#v2.1.0` sin React ni Elysia. Lecturas reales con documentos inventados, al implementar y al auditar: Claude Haiku 5.5 (`google-vertex/global`) acertó las 4, entre 1,1 y 1,5 s; GPT-6 Luna (`azure`) acertó 1 de 2, en 2,7 y 6,6 s (leyó `ALC-735` en una imagen clara de `AUD-735`). Coste total: menos de 0,001 USD (`D-9.14`).

## 3. Kit de app propia (OID y apps futuras)

### 3.1. Conector de servidor y UI de app propia

Planeado desde ya para ordenar la arquitectura por capas. Se ejecuta cuando nazca la App 3 (o por orden explícita del usuario) para validar el contrato sobre dos apps propias reales (`OID` + App 3).

- [x] 3.1.1 Extraer el núcleo de servidor para apps propias (`cid/own-app/server/*`), incluidas las rutas de Elysia de sesión, entrada, tema, aviso de cierre y borrado, y adoptarlo en `OID` (por orden del usuario antes de la App 3).
   - Verificación: `bunx tsc --noEmit` (0 errores); `bun test` en verde en `CID`, con una app ficticia de otro identificador, y en `OID`; `elysia` opcional y usada solo en `cid/own-app/server/*`; sin nada privado ni direcciones internas (`D-9.4`); navegador en `OID`. La comprobación con la App 3 real se hará cuando nazca.
   - Verificado el 2026-12-31 (CID `3c2bbfb` y `dfd9b8e`, etiqueta `v1.8.1`; OID `a483671` y `81211fb`; auditoría 2 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores en ambas), `bun test` en CID (`55 pass, 0 fail`) y OID (`91 pass, 0 fail`); instalación limpia sin Elysia ni React; 1.540 peticiones con respuestas, cookies y registros idénticos a los de OID `f040d30`; y en navegador, en local, entrar, recargar, tema, salir solo de OID y cerrar sesión. Desplegado en `app2`, con `/health` en `200` (`D-9.11`).
- [x] 3.1.2 Extraer las piezas de frontend repetibles en toda app propia (`cid/own-app/web/*`): `GoogleSignInButton`, `UidSignInButton`, `account-theme`, `auth-api` (incluyendo `shouldInvalidateSessionOnFocus`), `LocalSignOutDialog`, `use-sign-out` y `session-focus`, y adoptarlas en `OID`.
   - Verificación: `bunx tsc --noEmit` (0 errores); `bun test` en verde en `CID` y `OID`; CSS de `OID` sin el acento de otra app; navegador en `OID`. La comprobación con la App 3 real se hará cuando nazca.
   - Verificado el 2026-12-31 (CID `b02b17d`, etiqueta `v1.9.0`; OID `0eca8d2`; auditoría 1 sin errores ni observaciones): `bunx tsc --noEmit` (0 errores en ambas), `bun test` en CID (`63 pass, 0 fail`) y OID (`86 pass, 0 fail`); CSS de OID idéntico al anterior, solo con `accent-oid`; y en navegador, en local, escritorio y móvil: entrar, avisos, tema, modal, las dos salidas y sesión cerrada desde UID. Desplegado en `app2`, con `/health` en `200` (`D-9.12`).
