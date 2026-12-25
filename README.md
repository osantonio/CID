# CID

Tema común de estilos para aplicaciones web con Tailwind CSS v4 y Bun: tipografía (`Inter Variable`), paleta de grises en modo claro y oscuro, colores de estado (`info`, `success`, `warning`, `error`) y acentos seleccionables por aplicación (`accent-uid`, `accent-oid`).

## Instalación

Instala el paquete fijando una etiqueta de versión exacta en `package.json`:

```json
{
  "dependencies": {
    "cid": "github:osantonio/CID#v1.0.0"
  }
}
```

Luego ejecuta `bun install`.

## Uso

1. Carga la hoja de estilos en el HTML de entrada de la aplicación:

```html
<html lang="es" class="accent-uid">
  <head>
    <link rel="stylesheet" href="cid/theme.css" />
  </head>
</html>
```

2. Elige la clase de acento correspondiente en `<html>` (`accent-uid` o `accent-oid`). El modo oscuro se activa añadiendo la clase `dark` a `<html>`.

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

## Advertencias importantes

- **No muevas etiquetas publicadas:** cada cambio debe publicarse con una versión y una etiqueta nuevas.
- **Escaneo de Tailwind en archivos versionados:** Tailwind lee todos los archivos de la aplicación que Git no ignora, incluidas las pruebas y la documentación versionada. Si un archivo nombra la clase de acento de otra aplicación, ese acento se incluirá en la hoja CSS generada.
