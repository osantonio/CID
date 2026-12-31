# Proyecto — CID

## Documentos generales

- [Proyecto general](../docs/proyecto.md)
- [Decisiones](../docs/decisiones.md) (ámbito global: `D-9.1` a `D-9.9` en [`9-aspecto-comun.md`](../docs/decisiones/global/9-aspecto-comun.md))

## Qué es CID

Librería interna común para las aplicaciones del ecosistema (`AUID`, `UID`, `OID` y apps futuras):

1. **Aspecto y componentes UI:** hoja base `theme.css` (tipografía `Inter Variable`, paleta claro/oscuro, colores de estado y acentos `accent-uid` / `accent-oid` con Tailwind CSS v4) y componentes React presentacionales puros (`cid/navbar`, `cid/footer`), más la lógica del tema en el navegador (`cid/theme`, `cid/use-theme`).
2. **Utilidades compartidas de servidor (`D-9.4`):** módulos TypeScript puros sobre APIs nativas de Bun/Node bajo `cid/server/*` para evitar duplicar lógica de seguridad, contexto de cliente, configuración y cierre de sesión interno entre servicios.

## Alcance y reglas clave

- Las aplicaciones consumen `CID` fijando una etiqueta exacta de GitHub (`github:osantonio/CID#vX.Y.Z`) y no editan su contenido.
- No se mueven etiquetas publicadas; cada cambio sale con una versión nueva.
- `react` y `tailwindcss` son `peerDependencies` opcionales para que `AUID` (API pura) instale `CID` sin React (`tailwindcss@4.3.5` se mantiene en `devDependencies` para `bun run catalogo`, `D-9.4`).
- El repositorio **permanece público** en GitHub (`D-9.4`, porque Bun `1.5.0` no autentica descargas `github:`/`git+https://` en repos privados); nunca entran claves, tokens, datos privados ni URLs internas.
- Los componentes UI en `src/` se mantienen puros (sin router, sesión ni acceso a `window` en render) y los módulos de `src/server/` no dependen de frameworks HTTP como `elysia`.
