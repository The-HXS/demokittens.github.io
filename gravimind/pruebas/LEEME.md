# Pruebas de Gravimind

Todas leen `../index.html`; ninguna lo cambia. Ninguna usa un visor.

## Qué hace falta

- Node 22 o más nuevo.
- Playwright con su Chromium: `npm install playwright` y `npx playwright install chromium`.
- Solo para `real.cjs`: tres archivos de three.js r170, con las mismas rutas que tienen en su repo.
  - `build/three.module.js`
  - `examples/jsm/loaders/RGBELoader.js`
  - `examples/textures/equirectangular/venice_sunset_1k.hdr`

## Cómo correrlas

Desde esta carpeta:

```
node puro.test.mjs ../index.html
node pagina.test.cjs ../index.html salida
node sombreador.test.cjs ../index.html salida
node real.cjs ../index.html /ruta/a/three.js salida
```

Las tres primeras terminan con cuántas pasaron. Con la 0.2.4 son 58, 125 y 15. `real.cjs` no cuenta nada: imprime la revisión automática, el registro y la consola, y deja imágenes en `salida/` para verlas.

## Qué cubre cada una

| Archivo | Qué prueba | Qué no prueba |
| --- | --- | --- |
| `puro.test.mjs` | Las cuentas de la página, sacadas del bloque marcado `<puro>`: medición, exposición, enfoque, pupila, giro, saltos y plano negro. | Nada de dibujo. |
| `pagina.test.cjs` | El flujo completo de la página en Chromium, con un three.js simulado y un visor falso: arranque, vista previa, sesiones, palanca, cierre y fallas. | El dibujo real, three.js de verdad y cualquier visor. |
| `sombreador.test.cjs` | El sombreador de desenfoque en WebGL2 real, fuera de three.js. | Su unión con three.js. |
| `real.cjs` | La página con three.js r170 y el HDR de verdad, en la vista previa en 2D. Se revisa a ojo. | El modo inmersivo: sin visor no hay sesión. |
| `medidas.cjs` | El tamaño del marco de la vista previa en tres anchos de ventana. | — |

## Los simulados

- `three-simulado.js` hace de three.js y no dibuja nada. Es estricto: leer o asignar un miembro que no declara lanza un error, así caza nombres mal escritos. No garantiza que three.js de verdad se porte igual.
- `rgbe-simulado.js` hace del cargador de HDR y devuelve un entorno sintético, con lo brillante hacia +X.
- El visor falso vive dentro de `pagina.test.cjs`. Sus espacios de referencia se desplazan con las reglas de WebXR, y trae un control con palanca que la prueba mueve.
