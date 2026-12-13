# Checkpoint de Gravimind

**Hora:** `2026-12-12T23:53:04-06:00` (centro de México). Sale del reloj del equipo donde se armó esto; no se verificó contra otra fuente.

Este archivo dice dónde quedó el trabajo y cómo retomarlo. Qué hace la página y cómo se ajusta está en el [README](README.md).

## Dónde está todo

- **Repositorio:** `The-HXS/demokittens.github.io`, rama `gravimind`, carpeta `gravimind/`. Las ramas `main` y `reina-xr` no se tocan desde aquí.
- **Versión en código:** 0.2.4. Se lee en el `<title>` de `index.html`.
- **Publicación:** un sitio de Netlify publica la rama `gravimind` desde la raíz del repo, así que la página queda en `…/gravimind/`. Lo que llega a la rama se publica solo; el primer despliegue tardó unos 7 segundos.
- **Pruebas:** en `pruebas/`, con su [LEEME](pruebas/LEEME.md).
- **De internet, al abrir:** three.js r170 y `venice_sunset_1k.hdr`, los dos desde jsDelivr. Todavía no hay copia en el repo.

## Qué hace la 0.2.4

- Entra a VR y a passthrough desde el navegador del visor.
- La exposición se adapta a donde miras, con un solo número para el fondo y la geometría.
- El foco sigue a la cabeza y cada tarjeta se desenfoca según su distancia, sin posproceso.
- Cuatro tarjetas de dos caras, a 0.9, 2, 9 y 25 m. El gatillo voltea la que estés mirando.
- La palanca gira la vista por saltos de 30° y te mueve por saltos de medio metro, con viñeta.
- Un plano negro pintado en el entorno, para ver abrirse la exposición.
- El letrero muestra exposición, foco, iris y cuadros por segundo.

## Confirmado en el visor

Quest 3, 12 de diciembre de 2026. Lo reportó Rey durante la sesión; nadie más lo ha revisado.

- Entra a VR desde la dirección HTTPS de Netlify (0.2.1). Abierta como archivo suelto en el visor, no entra.
- El desenfoque funciona, y que el foco siga a la cabeza y no a los ojos convence (0.2.1).
- El gatillo voltea la tarjeta que se mira (0.2.2).
- Va estable a 72 cuadros por segundo (0.2.2).
- El plano negro abre la exposición, pero lento (0.2.2).
- La esfera cromada refleja el mismo entorno, plano negro incluido. No refleja las tarjetas (0.2.3).
- El aro magenta cae sobre el sol (0.2.3).
- Los saltos alcanzan para moverse (0.2.3).
- La letra de 10 cm, a 2 m, se lee perfecta.

## Probado solo fuera del visor

- 58 pruebas de las cuentas, 125 comprobaciones de la página con un three.js simulado y un visor falso, y 15 del sombreador en WebGL2. Todas pasan con la 0.2.4.
- Con three.js r170 de verdad y el HDR de verdad, en la vista previa en 2D: arranca sin errores, el enfoque queda activo, la esfera refleja el mismo entorno, el plano negro abre la exposición hasta +4 pasos y la tarjeta de 25 m sale donde debe.

## Sin probar

- La tarjeta de 25 m dentro del visor.
- Passthrough desde la dirección HTTPS.
- Entrar por el botón de VR de la barra de direcciones desde la dirección HTTPS.
- Del giro y de la viñeta no hay reporte directo: se usaron, pero nadie dijo cómo se sienten.
- El rendimiento con más tarjetas que estas cuatro.

## Decisiones tomadas

- **Sin posproceso.** El desenfoque va dentro del material de cada tarjeta, y el fondo usa los niveles borrosos que three.js ya calcula.
- **Moverse por saltos.** Giro de 30° y avance de medio metro por empujón. Teletransporte no, por ahora.
- **El plano negro va en la imagen del entorno**, no como geometría. Así lo ven los reflejos, la luz y la medición.
- **Reflejo de las tarjetas en la esfera:** para después, horneado.
- **three.js fijo en r170.** Subirlo es el primer paso de la ruta de fotorrealismo del README.

## Abierto

- La exposición tarda unos 4 segundos en abrir sobre el plano negro. Falta decidir si se acelera; el ajuste es `toscuro`.
- No se investigó si alguien más tiene un desenfoque así en el Quest.
- Por qué el navegador rechaza la sesión cuando la página se abre como archivo suelto.
- Seguimiento de ojos: hasta donde sé, una página web no lo recibe. Sin verificar.

## Siguiente paso

1. Rey pasa las estipulaciones de la app. El formato está al final de este archivo.
2. Paso 2 de la ruta del README: importar una imagen desde Descargas y verla en una tarjeta.

## Para retomar en una sesión nueva

1. Leer el README y este archivo.
2. Verificar repositorio, rama `gravimind` y versión en código antes de editar.
3. No modificar `main` ni `reina-xr`.
4. Correr las pruebas antes y después de cambiar algo.
5. Preguntar antes de subir a la rama: lo que llega ahí queda publicado.
6. No reescribir lo que ya funciona sin pedirlo, y distinguir siempre lo probado de lo supuesto.
7. No guardar credenciales ni datos privados: el repositorio es público.

## Cómo pasar las estipulaciones de la app

- **Texto llano, una por renglón, con tus palabras.** Dictadas en el chat sirven igual: de ahí se pasan a un archivo `ESTIPULACIONES.md` en esta carpeta.
- **Cada una como algo que quieres poder hacer, y cómo sabrás que quedó.** Por ejemplo: «Importo una imagen desde Descargas y la cuelgo en un muro. Queda cuando la veo por los dos lados y sigue ahí al volver a abrir.»
- **En orden de importancia.** La primera es la que más urge.
- **Lo que no va en esta versión, también dicho.**
- **Lo fijo, en renglón aparte:** en qué equipo corre, qué no se paga, dónde se guarda.
- **Dibujos, capturas y referencias,** como imágenes en una carpeta `referencias/`, con una línea que diga qué muestran.
- Para una app de iOS aplica igual. Solo se agrega para qué equipos y qué versión del sistema.
