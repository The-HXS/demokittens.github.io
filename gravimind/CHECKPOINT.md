# Checkpoint de Gravimind

**Hora:** `2026-12-13T03:11:34-06:00` (centro de México). Sale del reloj del equipo donde se armó esto; no se verificó contra otra fuente.

Este archivo dice dónde quedó el trabajo y cómo retomarlo. Qué hace la página y cómo se ajusta está en el [README](README.md).

## Dónde está todo

- **Repositorio:** `The-HXS/demokittens.github.io`, rama `gravimind`, carpeta `gravimind/`. Las ramas `main` y `reina-xr` no se tocan desde aquí.
- **Versión en código:** 0.3.0. Se lee en el `<title>` de `index.html`.
- **Publicación:** un sitio de Netlify publica la rama `gravimind` desde la raíz del repo, así que la página queda en `…/gravimind/`. Lo que llega a la rama se publica solo.
- **La 0.3.0 se subió a la rama el 13 de diciembre de 2026,** con el visto bueno de Rey y sin haber corrido antes en un visor. La 0.2.4 queda de respaldo en `gravimind/0.2.4/`, o sea en `…/gravimind/0.2.4/`.
- **Pruebas:** en `pruebas/`, con su [LEEME](pruebas/LEEME.md).
- **De internet, al abrir:** three.js r170 y `venice_sunset_1k.hdr`, los dos desde jsDelivr. Todavía no hay copia en el repo.
- **El tablero de cada quien** vive en el navegador de su visor (`localStorage`, clave `gravimind-tablero-v1`). No está en el repo ni en ningún servidor.

## Qué hace la 0.3.0

Todo lo de la 0.2.4 (exposición que se adapta, foco que sigue a la cabeza, cuatro tarjetas de dos caras, plano negro, telemetría), más:

- Moverse como con un dron: palanca derecha para trasladarte, izquierda para subir, bajar y girar. Un toque salta; sostenida, corre.
- A o X traen todo frente a ti, a tu altura. Lo mismo si el visor avisa que se recentró.
- Un rayo por control. El agarre toma y mueve figuras y paneles; B crea una figura, Y un panel; el gatillo borra lo que llevas (un panel, a la segunda).
- Paneles de proyecto: título, seis ranuras con nombre (A1 a A6) y ocho conectores de 5 cm. Cables entre conectores de paneles distintos.
- El título de cada panel se edita con un teclado dentro de la escena, o desde un campo de texto de la página.
- El tablero se guarda en el navegador y se recupera al abrir.
- `?seguro=1` apaga todo lo nuevo menos el giro y los saltos.
- Los comentarios del código están en inglés; los nombres, en español.

## Confirmado en el visor

Quest 3, 12 de diciembre de 2026. Lo reportó Rey durante la sesión; nadie más lo ha revisado. **De la 0.3.0, nada todavía.**

- Entra a VR desde la dirección HTTPS de Netlify (0.2.1). Abierta como archivo suelto en el visor, no entra.
- El desenfoque funciona, y que el foco siga a la cabeza y no a los ojos convence (0.2.1).
- El gatillo voltea la tarjeta que se mira (0.2.2).
- Va estable a 72 cuadros por segundo (0.2.2).
- El plano negro abre la exposición, pero lento (0.2.2).
- La esfera cromada refleja el mismo entorno, plano negro incluido. No refleja las tarjetas (0.2.3).
- El aro magenta cae sobre el sol (0.2.3).
- Los saltos alcanzan para moverse, y hacia atrás no encontró tope (0.2.3).
- La letra de 10 cm, a 2 m, se lee perfecta.

## Probado solo fuera del visor

- 80 pruebas de las cuentas, 223 comprobaciones de la página con un three.js simulado y un visor falso de dos controles, y 15 del sombreador en WebGL2. Todas pasan con la 0.3.0.
- Con three.js r170 de verdad y el HDR de verdad, en la vista previa en 2D: arranca sin errores; exposición y enfoque dan los mismos números que con la 0.2.4; figuras, paneles, conectores, cables, teclado, rayos y rejilla se dibujan; el tablero se guarda y se recupera.
- Los comentarios se pasaron a inglés con una herramienta que comprueba que el código, sin comentarios, quedó idéntico.

## Sin probar

- Toda la 0.3.0 dentro del visor.
- Si el navegador del Quest avisa a la página cuando el visor se recentra.
- La tecla TECLADO QUEST, que llama al teclado del visor. Hay un reporte en el sitio de Meta de que su ejemplo tumbó el navegador.
- Lo que ya estaba pendiente: la tarjeta de 25 m en el visor, passthrough y el botón de VR de la barra desde la dirección HTTPS, cómo se sienten el giro y la viñeta, y el rendimiento con más carga.

## Decisiones tomadas

- **Sin posproceso.** El desenfoque va dentro del material de cada tarjeta, y el fondo usa los niveles borrosos que three.js ya calcula.
- **Palancas como en un dron** (pedido de Rey): la izquierda manda la altura y el giro; la derecha, el traslado.
- **Saltos y corrido conviven:** un toque salta, sostener corre. Teletransporte no, por ahora.
- **Las herramientas no pasan por la exposición ni se desenfocan:** paneles de proyecto, cables, teclado, rayos y rejilla. Las figuras sí: son parte del mundo.
- **Conectores de 5 cm, siempre a la vista** (decisión de Rey; la otra propuesta era mostrarlos solo de cerca).
- **Seis ranuras por panel, en dos filas de tres** (decisión de Rey: dar una referencia evita la parálisis).
- **Teclado de teclas dentro de la escena,** como el de Reina XR. El teclado del visor queda como tecla aparte, de prueba.
- **Borrar un panel pide dos gatillos;** una figura, uno.
- **El tablero se guarda en el navegador,** y al leerlo se revisa: lo que no tiene sentido se descarta.
- **Cambiar de tamaño los paneles:** fuera de la 0.3.0. Primero hay que ver en el visor que tomar y mover funciona.
- **Cada cosa nueva tiene su interruptor,** y `?seguro=1` las apaga juntas.
- **Comentarios en inglés, nombres en español.** Pasar los nombres es reescribir código que funciona: se hace si Rey lo pide.
- **El plano negro va en la imagen del entorno**, no como geometría.
- **Reflejo de las tarjetas en la esfera:** para después, horneado.
- **three.js fijo en r170.** Subirlo es el primer paso de la ruta de fotorrealismo del README.

## Abierto

- Si los nombres de funciones y variables también pasan a inglés.
- La exposición tarda unos 4 segundos en abrir sobre el plano negro. Falta decidir si se acelera; el ajuste es `toscuro`.
- No se sabe si alguien más tiene un desenfoque así en el Quest.
- Por qué el navegador rechaza la sesión cuando la página se abre como archivo suelto.
- Seguimiento de ojos: hasta donde sé, una página web no lo recibe. Sin verificar.

## Siguiente paso

1. Rey prueba la 0.3.0 en el visor con la lista «Qué probar» del README, y dice qué funciona y qué no. Si algo falla: `?seguro=1`, o la 0.2.4 en `…/gravimind/0.2.4/`.
2. Rey pasa las estipulaciones de la app. El formato está al final de este archivo.
3. Llenar una ranura: importar una imagen desde Descargas.

## Para retomar en una sesión nueva

1. Leer el README y este archivo.
2. Verificar repositorio, rama `gravimind` y versión en código antes de editar.
3. No modificar `main` ni `reina-xr`.
4. Correr las pruebas antes y después de cambiar algo.
5. Preguntar antes de subir a la rama: lo que llega ahí queda publicado.
6. No reescribir lo que ya funciona sin pedirlo, y distinguir siempre lo probado de lo supuesto.
7. No guardar credenciales ni datos privados: el repositorio es público.
8. Los comentarios nuevos van en inglés. El bloque marcado `<puro>` en `index.html` lo recortan las pruebas: sus dos marcas no se tocan.

## Cómo pasar las estipulaciones de la app

- **Texto llano, una por renglón, con tus palabras.** Dictadas en el chat sirven igual: de ahí se pasan a un archivo `ESTIPULACIONES.md` en esta carpeta.
- **Cada una como algo que quieres poder hacer, y cómo sabrás que quedó.** Por ejemplo: «Importo una imagen desde Descargas y la cuelgo en un muro. Queda cuando la veo por los dos lados y sigue ahí al volver a abrir.»
- **En orden de importancia.** La primera es la que más urge.
- **Lo que no va en esta versión, también dicho.**
- **Lo fijo, en renglón aparte:** en qué equipo corre, qué no se paga, dónde se guarda.
- **Dibujos, capturas y referencias,** como imágenes en una carpeta `referencias/`, con una línea que diga qué muestran.
- Para una app de iOS aplica igual. Solo se agrega para qué equipos y qué versión del sistema.
