# Pruebas de Gravimind

Todas leen `../index.html`; ninguna lo cambia. Ninguna usa un visor.

## Qué hace falta

- Node 22 o más nuevo.
- Playwright con su Chromium: `npm install playwright` y `npx playwright install chromium`.
- Solo para `real.cjs` y `real-tablero.cjs`: tres archivos de three.js r170, con las mismas rutas que tienen en su repo.
  - `build/three.module.js`
  - `examples/jsm/loaders/RGBELoader.js`
  - `examples/textures/equirectangular/venice_sunset_1k.hdr`
- Solo para `comentarios.cjs`: `npm install acorn`.

## Cómo correrlas

Desde esta carpeta:

```
node puro.test.mjs ../index.html
node pagina.test.cjs ../index.html salida
node sombreador.test.cjs ../index.html salida
node real.cjs ../index.html /ruta/a/three.js salida
node real-tablero.cjs ../index.html /ruta/a/three.js salida
```

Las tres primeras terminan con cuántas pasaron. Con la 0.3.0 son 80, 223 y 15. `pagina.test.cjs` tarda unos tres minutos. Las dos `real` no cuentan nada: imprimen el registro y la consola, y dejan imágenes en `salida/` para verlas.

## Qué cubre cada una

| Archivo | Qué prueba | Qué no prueba |
| --- | --- | --- |
| `puro.test.mjs` | Las cuentas de la página, sacadas del bloque marcado `<puro>`: medición, exposición, enfoque, pupila, giro, saltos y corrido, plano negro, a qué apunta un rayo, paneles, teclado, títulos y guardado del tablero. | Nada de dibujo. |
| `pagina.test.cjs` | El flujo completo de la página en Chromium, con un three.js simulado y un visor falso: arranque, vista previa, sesiones, cierre y fallas. Desde la 0.3.0, también el tablero: moverse con dos controles, recentrar, figuras, paneles, cables, teclado, guardado e interruptores. | El dibujo real, three.js de verdad y cualquier visor. |
| `sombreador.test.cjs` | El sombreador de desenfoque en WebGL2 real, fuera de three.js. | Su unión con three.js. |
| `real.cjs` | La página con three.js r170 y el HDR de verdad, en la vista previa en 2D: exposición, enfoque, esfera, viñeta. Se revisa a ojo. | El modo inmersivo: sin visor no hay sesión. |
| `real-tablero.cjs` | Lo mismo para el tablero de la 0.3.0: figuras, paneles, conectores, cables, teclado, rayos, rejilla, y guardar y recuperar. Lo que solo sale dentro de una sesión se pone a mano por una puerta que solo existe en la copia que sirve la prueba. | Que los controles lo manejen: eso lo cubre `pagina.test.cjs`, con el simulado. |
| `medidas.cjs` | El tamaño del marco de la vista previa en tres anchos de ventana. | — |

## Los simulados

- `three-simulado.js` hace de three.js y no dibuja nada. Es estricto: leer o asignar un miembro que no declara lanza un error, así caza nombres mal escritos. También se queja si se dibuja con una geometría ya desechada, o con una posición que no es un número. No garantiza que three.js de verdad se porte igual.
- `rgbe-simulado.js` hace del cargador de HDR y devuelve un entorno sintético, con lo brillante hacia +X.
- El visor falso vive dentro de `pagina.test.cjs`. Sus espacios de referencia se desplazan con las reglas de WebXR. Trae un control solo con palanca y, aparte, dos controles completos: palanca, botones, rayo para apuntar y vibración. También puede «recentrarse» y decir que tiene teclado del sistema.

## Comentarios en inglés

Los comentarios de `index.html` van en inglés. `comentarios.cjs` ayuda a cambiarlos sin tocar el código:

```
node comentarios.cjs listar ../index.html
node comentarios.cjs comparar viejo.html nuevo.html
```

`comparar` quita los comentarios de las dos versiones y dice si el código que queda es idéntico. El bloque marcado `<puro>` lo recortan las pruebas: sus dos marcas no se tocan.
