---
trigger: model_decision
description: 'Propio del proyecto. Aplica al añadir, mover, renombrar, dividir o revisar piezas de CID, sus nombres públicos (`exports`), sus pruebas de capas o sus versiones, y al decidir si algo entra en CID. Regula qué entra, en qué capa va, cómo se nombra cada pieza, cuándo se crea una carpeta y cómo se publica un cambio de nombre.'
---

# 51: Reglas de la librería

## 51.1: Qué entra

51.1.1 DEBE: admitir en CID solo piezas técnicas que sirvan a más de una app, o que el usuario decida compartir antes de que exista la segunda. Las reglas y los datos de una sola app se quedan en ella.

51.1.2 Prohibido: incluir claves, tokens, datos privados o direcciones internas, porque el repositorio es público. Cada app entrega los suyos al usar la pieza.

## 51.2: Capas y carpetas

51.2.1 DEBE: ubicar cada pieza en una sola capa, que solo puede usar lo indicado. `tests/layers.test.ts` lo vigila, y toda capa o carpeta de capa nueva se añade a esa prueba en el mismo cambio.

| Capa | Carpeta | Puede usar |
|---|---|---|
| 1. Pantallas comunes | `src/ui/` | React y su propia carpeta |
| 2. Servidor para todas las apps | `src/server/` | `bun`, `node:*` y su propia carpeta |
| 3. Servidor de apps propias | `src/own-app/server/` | Elysia, `bun`, `node:*`, su propia carpeta y `src/server/` |
| 3. Pantallas de apps propias | `src/own-app/web/` | React, su propia carpeta y `src/ui/` |

51.2.2 DEBE: agrupar por función dentro de cada capa (ej. `database/`, `session/`) y crear la carpeta cuando la función tenga más de un archivo, no antes. Las pruebas siguen las mismas carpetas en `tests/`.

51.2.3 DEBE: añadir a `theme.css` un `@source not` por cada carpeta de servidor que quede fuera de `src/server/` y `src/own-app/server/`, con su caso en la prueba del CSS.

## 51.3: Nombres públicos

51.3.1 DEBE: dar a cada pieza un nombre público que diga qué contiene sin abrirla, en inglés, sin abreviaturas y con la capa delante (`cid/ui/…`, `cid/server/…`, `cid/own-app/server/…`, `cid/own-app/web/…`).
   - Excepto: `cid/theme.css`, que es la hoja de estilos de entrada.
   - Excepto: `env`, abreviatura ya establecida en el sector, y los identificadores propios `uid` y `auid`.

51.3.2 Prohibido: repetir el último tramo de un nombre público en dos piezas distintas, o usar dos palabras para el mismo concepto (ej. `logout` y `sign-out`).

51.3.3 DEBE: dar al archivo el mismo nombre que su último tramo público, salvo la mayúscula inicial de un componente (ej. `cid/ui/navbar` y `Navbar.tsx`). El nombre público no incluye la carpeta de función, para poder reordenar por dentro sin cambiar las apps.

51.3.4 DEBE: publicar cada pieza por separado en `exports`, sin un archivo que las reúna todas, y mantener en el `README.md` todos los nombres públicos y ninguno más.

## 51.4: Versiones

51.4.1 DEBE: subir el primer número de la versión (`X.0.0`) al quitar o renombrar un nombre público o cambiar su uso de forma incompatible, el segundo al añadir una pieza y el tercero al corregir.

51.4.2 DEBE: al renombrar, retirar el nombre anterior en la misma versión, sin dejar los dos, y abrir en el plan de cada app que lo use un punto para adaptarla. Ninguna se rompe entretanto, porque cada una fija su etiqueta.
