# Gravimind

Nombre clave (con i latina). App WebXR para llevar el registro visual de proyectos dentro de un visor Meta Quest. Corre en el navegador del visor; no se instala nada.

**Estado: 0.2.4.** Página de prueba de un "ojo" para el entorno HDR: exposición, iris y enfoque que se adaptan a donde miras, sin posproceso. Ya corre en VR en el visor. Esta versión agrega una cuarta tarjeta, a 25 m.

> **La 0.2.3 ya corrió en el visor** (Quest 3, 12 de diciembre de 2026), según tu prueba: se voltea la tarjeta que miras, el plano negro abre la exposición, los saltos te alcanzan para moverte, la esfera cromada refleja el mismo entorno y va estable a 72 cuadros por segundo. La tarjeta nueva de la 0.2.4 todavía no se ha visto en un visor. El detalle está en [Qué está probado](#qué-está-probado).

Dónde quedó el trabajo y cómo retomarlo: [CHECKPOINT.md](CHECKPOINT.md).

## Publicar

- Vive en la rama `gravimind` del repo, en la carpeta `gravimind/`. Es un sitio estático: sin build y sin instalar nada.
- Un sitio de Netlify publica esa rama desde la raíz del repo, así que la página queda en `…/gravimind/`. Por defecto, Netlify publica solo cada cambio que llega a esa rama.
- **Hay que abrirla desde su dirección HTTPS.** Con el `index.html` abierto directo en el navegador del visor, la 0.2 no entró a VR ni a passthrough: `NotSupportedError: The specified session configuration is not supported`. Servida por Netlify, la 0.2.1 sí entró. Ese error es el rechazo genérico del navegador y no dice el motivo; por qué rechaza el archivo suelto, no lo sé.
- Al abrirse, la página baja dos cosas de internet: three.js r170 (del CDN jsDelivr, versión fija) y el entorno HDR. Pendiente: guardar copia de ambos en el repo.

## Lo nuevo en la 0.2.4

- **Cuarta tarjeta, a 25 m.** Dice MUY LEJOS, es de color ocre y queda a la derecha de la verde. Mide 7.8 × 4.9 m, así que a la vista se ve del mismo tamaño que las de 0.9 m y 9 m. También se enfoca, se desenfoca y se voltea.

## Lo nuevo en la 0.2.3

- **Saltos con la palanca.** Empujarla hacia adelante te avanza medio metro hacia donde mira tu cabeza; hacia atrás, te regresa. Es un salto por empujón, con la misma viñeta del giro. Si la empujas en diagonal manda el eje más empujado: o giras o avanzas. No cambias de altura y nada te detiene: puedes atravesar las tarjetas.
- **Orilla del plano negro.** Salía dentada. Ahora se difumina a lo ancho de unos tres píxeles del entorno.

## Lo nuevo en la 0.2.2

- **Giro con la palanca.** Dentro del visor, la palanca de cualquiera de los controles gira la vista 30° por empujón, hacia el lado que la empujes. Hay que soltarla para dar el siguiente. Gira la vista y no la escena: lo que cambia es el espacio de referencia del visor, así que fondo, reflejos, tarjetas, medición y foco giran juntos.
- **Viñeta al girar.** Con cada salto la orilla de la vista se oscurece y se vuelve a abrir en un tercio de segundo. Es un plano negro con un hueco al centro, pegado a la cabeza, hecho con un material de los que ya trae three.js.
- **Plano negro.** Un cuadrado oscuro pintado en la imagen del entorno, alto y del lado contrario a lo más brillante. Cubre 11 % de todo el entorno y queda seis pasos abajo de la luminancia media. Al mirarlo, la exposición se abre hasta su tope. Como va en la imagen, también sale en los reflejos de la esfera cromada y le quita luz a la gris. Está en el infinito, como el resto del entorno: no tiene paralaje.
- **Cualquier tarjeta se voltea.** El gatillo (o un toque, en la vista previa) gira la tarjeta que tengas al centro de la mirada. Si no miras ninguna, gira la de en medio.
- **Telemetría.** El letrero muestra cuadros por segundo, cuánto tardó el peor cuadro y cuántos se perdieron en el último segundo. El resumen de la sesión trae el total de perdidos.

## Lo nuevo en la 0.2.1

- **Botón de VR del navegador.** La página le ofrece la sesión al navegador (`navigator.xr.offerSession`), que, hasta donde sé, es lo que hace A-Frame en el proyecto Reina XR. Con eso el navegador del Quest puede poner su propio botón de VR en la barra de direcciones. Los botones de la página siguen igual.
- **Aviso de página incrustada.** La revisión automática tiene un renglón nuevo, «Dirección propia». Si la página está dentro de otra, lo dice ahí y bajo los botones.
- **Rechazos con explicación.** Cuando el navegador rechaza la sesión, lo de hasta arriba del registro dice qué hacer.

## Lo nuevo en la 0.2

- **Autoenfoque.** El foco se va a lo que tienes al centro de la mirada y tarda un instante en llegar, como un ojo.
- **Desenfoque sin posproceso.** Cada tarjeta se desenfoca según su distancia al plano de foco, con todo y sus bordes. El fondo también, cuando hace falta.
- **Iris.** La pupila es la misma de la exposición: con mucha luz se cierra y todo sale más nítido; con poca, se abre y el desenfoque crece.
- **Tres tarjetas a distintas distancias** (0.9 m, 2 m y 9 m) para ver el foco ir y venir.
- Con `?foco=0` las tarjetas se dibujan como en la 0.1. Si el sombreador no compila en algún equipo, la página lo dice y hace lo mismo sola.

## Qué probar

Desde la vista previa (iPhone o computadora):

1. Mira la tarjeta de en medio: debe verse nítida, y las de los lados, borrosas.
2. Arrastra hasta la tarjeta de CERCA (izquierda) y luego hasta la de LEJOS (derecha) y la de MUY LEJOS (más a la derecha). El foco tarda un instante en llegar.
3. Mira al cielo: las tres tarjetas se desenfocan.
4. Con una tarjeta desenfocada a la vista, gira hacia lo brillante y hacia lo oscuro. Con luz el iris se cierra y el desenfoque baja; con poca luz, sube. El letrero muestra foco e iris.

Con el visor puesto:

5. Entra en VR. La tarjeta de en medio aparece frente a ti y dice CARA A. Con el gatillo gira la tarjeta que estés mirando: la CARA B debe leerse al derecho y su flecha apuntar a tu derecha.
6. Empuja a un lado la palanca de un control: la vista gira 30° hacia ese lado y la orilla se oscurece un instante. Con seis empujones das media vuelta.
7. Empújala hacia adelante o hacia atrás: avanzas o retrocedes medio metro por empujón. Acércate a la esfera cromada, mira qué refleja y luego da media vuelta: debe ser lo que tenías a la espalda.
8. Busca el plano negro: está alto, del lado contrario a lo más brillante. Al mirarlo la exposición se abre; al volver a lo brillante, se cierra.
9. Mira el letrero: cuadros por segundo, el peor cuadro y los perdidos en el último segundo.
10. Al voltear, todo se cierra y se abre junto: fondo, esferas y tarjetas. El reflejo de la esfera cromada brilla igual que el fondo.
11. El aro magenta rodea la zona más brillante del entorno. Si cae en otro lado, la medición apunta mal.
12. El foco sigue a tu cabeza, no a tus ojos. Fíjate si el desenfoque estorba cuando miras de reojo.
13. Fíjate hasta qué renglón numerado lees sin acercarte.
14. Sal con el botón Meta y entra con passthrough: debes ver tu cuarto alrededor de las tarjetas.

Si algo falla, el motivo queda en el **Registro**, al final de la página. La **Revisión automática** dice si el enfoque quedó activo.

## Qué hay en la escena

| Cosa | Para qué |
| --- | --- |
| Tarjeta de en medio, 1.6 × 1 m a 2 m | La imagen de dos caras. Dos planos espalda con espalda, así que desde atrás no sale en espejo. |
| Tarjeta de CERCA, 0.28 × 0.175 m a 0.9 m | Para ver el foco. Mide a la vista lo mismo que la de lejos. |
| Tarjeta de LEJOS, 2.8 × 1.75 m a 9 m | Lo mismo, diez veces más lejos y diez veces más grande. |
| Tarjeta de MUY LEJOS, 7.8 × 4.9 m a 25 m | Lo mismo, todavía más lejos: sirve para ver que de 9 m en adelante el foco ya casi no cambia. |
| Esfera cromada y esfera gris | Geometría iluminada solo por el entorno (IBL). La cromada es la prueba de que fondo y geometría comparten exposición. |
| Letrero bajo la tarjeta | Exposición en pasos, cuadros por segundo, distancia de foco y diámetro del iris. Es un instrumento: no pasa por la exposición ni por el desenfoque. |
| Plano negro, pintado en el entorno | Algo muy oscuro que mirar, para ver abrirse la exposición. Se quita con `?plano=0`. |
| Viñeta | Oscurece la orilla de la vista un instante al girar. Se quita con `?vineta=0`. |
| Aro magenta | Señala la celda más brillante según la medición. Se quita con `?marca=0`. |
| Entorno | `venice_sunset_1k.hdr`, de los ejemplos de three.js: un muelle de Venecia al atardecer, con el sol bajo sobre la laguna. Hasta donde sé viene de Poly Haven, con licencia CC0. |

Todavía no se dibujan los controles ni las manos: dentro de VR no los vas a ver.

## Cómo funciona la exposición

1. Al cargar, el entorno HDR se resume en una rejilla de 64 × 32 luminancias, cada una con su dirección.
2. En cada cuadro se saca el promedio logarítmico de luminancia dentro de un cono alrededor de tu mirada, con más peso al centro.
3. Exposición objetivo = `clave / luminancia medida`, con topes al cerrar y al abrir.
4. La exposición persigue al objetivo: rápido al cerrar, lento al abrir.
5. El resultado va a **un solo número** del renderer (`toneMappingExposure`). three.js lo aplica igual al fondo y a toda la geometría.
6. El plano negro se pinta en la imagen del entorno antes de armar la rejilla, así que la medición lo ve como ve todo lo demás. La exposición de referencia se saca del entorno sin el plano: con él o sin él, lo demás se ve igual.

Dos condiciones mantienen parejos al fondo y a la geometría: el fondo es un HDR lineal, y ningún material del mundo se sale de la curva de tonos. Solo el letrero y el aro quedan fuera, a propósito.

## Cómo funciona el enfoque

Todo se lleva en dioptrías (1 / metros).

1. **A dónde miras.** Sale un rayo del centro de la mirada contra las tarjetas, el letrero y las esferas. Si no toca nada, salen ocho más a 3.5° alrededor, y si tampoco, ocho a 8°. Lo que toque fija la distancia de foco; si nada, el foco se va al infinito.
2. **El foco llega suave.** Persigue a su objetivo con una constante de tiempo (`tfoco`).
3. **El iris.** Pupila = `apertura × 2^(pasos de exposición / 2)`, entre la mitad y el doble. Un paso de luz es raíz de 2 en diámetro.
4. **Cuánto se desenfoca cada cosa.** Diámetro angular del círculo de confusión = `pupila × |dioptrías de foco − 1 / distancia|`. Es la lente delgada, vista desde la lente.
5. **Las tarjetas.** El sombreador de cada tarjeta lee su propia textura con doce tomas en dos anillos, cada una en el nivel de mipmap que cubre su parte del disco. El plano crece lo justo para que el borde también se difumine y se mezcle con lo de atrás. Pasa antes de la curva de tonos, así que comparte la exposición.
6. **El fondo.** Usa los niveles borrosos que three.js ya calculó para el entorno (`backgroundBlurriness`). Solo entra cuando el desenfoque pedido supera la resolución del propio entorno; con el de 1k y la pupila media, eso pasa al enfocar a menos de 1.3 m.

**Por qué sin posproceso.** El desenfoque clásico es un pase de pantalla completa. La documentación de Meta sobre foveación en WebXR, que citó la investigación, dice que al cambiar de destino de render a medio cuadro dejan de funcionar la foveación y el MSAA. Hecho dentro del material, el desenfoque no cambia de destino de render.

**Límites, todos conocidos:**

- Solo se desenfocan las tarjetas y el fondo. Las esferas no: son geometría, y eso sí pediría posproceso.
- El foco sigue a tu cabeza, no a tus ojos. Hasta donde sé, el visor no le da a una página web hacia dónde miran los ojos. En la vista previa no importa; en el visor hay que ver si estorba.
- Es un disco suave, sin la forma del diafragma ni destellos en las altas luces.
- Sale alrededor de 12 % más ancho que el disco ideal, según lo medido.
- Dos tarjetas desenfocadas que se crucen pueden mezclarse en el orden equivocado: se ordenan por la distancia a su centro.

## Ajustes

Se cambian desde la dirección, sin tocar el código: `…/index.html?apertura=50&tono=aces`

| Ajuste | Valor inicial | Qué hace |
| --- | --- | --- |
| `foco` | `1` | `1` enfoque con desenfoque; `0` todo nítido, como en la 0.1. |
| `apertura` | `25` | Diámetro de la pupila con la exposición media, en mm. 25 es como un 50 mm a f/2; un ojo real anda en 4. |
| `iris` | `1` | Cuánto sigue la pupila a la exposición. `0` la deja fija. |
| `tfoco` | `0.35` | Segundos que tarda el foco en llegar. |
| `hdr` | `venice_sunset_1k` | Entorno. Un nombre de los ejemplos de three.js, o la ruta o URL de un `.hdr` tuyo. |
| `tono` | `neutral` | Curva de tonos: `neutral`, `aces`, `agx`, `reinhard`, `cineon`, `lineal`. |
| `auto` | `1` | `1` exposición automática, `0` fija. |
| `clave` | `0.18` | Gris medio al que se lleva la luminancia medida. |
| `comp` | `0` | Compensación de exposición, en pasos. |
| `fuerza` | `1` | Cuánto se adapta la exposición: `0` nada, `1` todo. |
| `evmin` / `evmax` | `-6` / `4` | Topes al cerrar y al abrir, en pasos respecto a la exposición media. |
| `tclaro` / `toscuro` | `0.4` / `1.6` | Segundos para adaptarse hacia lo brillante y hacia lo oscuro. |
| `campo` | `55` | Medio ángulo del cono de medición, en grados. |
| `centro` | `1.5` | Peso del centro de la mirada. `0` es parejo. |
| `blanco` | `0.75` | Nivel del blanco de las tarjetas con la exposición media. |
| `marca` | `1` | Muestra el aro de calibración. |
| `escala` | `1` | Resolución dentro del visor. De `1.2` a `1.5` se ve más nítido y pesa más. |
| `giro` | `30` | Grados que gira la vista con cada empujón de la palanca. `0` lo apaga. |
| `paso` | `0.5` | Metros que avanzas o retrocedes con cada empujón hacia adelante o hacia atrás. `0` los apaga. |
| `vineta` | `0.35` | Segundos que dura la viñeta tras cada giro. `0` la quita. |
| `plano` | `0.11` | Fracción de todo el entorno que cubre el plano negro. `0` lo quita. |
| `planoel` | `65` | Altura del centro del plano, en grados. `90` es el cenit. |

## Qué está probado

**Probado aquí con three.js de verdad** (r170 y el `venice_sunset_1k.hdr` auténtico, leídos de su repo en GitHub), en la vista previa en 2D y sin visor:

- La página arranca sin errores ni avisos, y el enfoque queda activo: el sombreador compila con los `#include` de three.js.
- La esfera cromada refleja el mismo entorno que se ve de fondo, plano negro incluido. Vista de cerca muestra el atardecer y el edificio amarillo que quedan detrás de la cámara.
- Mirando de lleno el plano negro, la exposición sube a su tope de +4 pasos: va en +2.2 al segundo, +3.0 a los 2 s y +3.7 a los 4 s. Mirando el sol baja a −1.8.
- La viñeta, forzada a tope, deja limpio el centro y negra la orilla.
- Un toque voltea la tarjeta y la CARA B se lee al derecho.
- La tarjeta de 25 m sale a la derecha de la verde y del mismo tamaño a la vista.

**Probado aquí con un three.js simulado y un visor falso:**

- Las cuentas de medición, exposición, enfoque, pupila, colocación, giro, saltos y plano negro: 58 pruebas en Node. Incluye que el círculo de confusión coincida con la fórmula clásica de lente delgada, que el giro no desplace la cabeza, que el salto mida lo pedido y que el plano cubra la fracción pedida.
- El sombreador de desenfoque, en WebGL2 real dentro de Chromium pero fuera de three.js: 15 comprobaciones. Compila y enlaza. Enfocada, la tarjeta sale idéntica a su textura. Desenfocada, conserva el brillo medio, el borde se abre centrado en la orilla y el desenfoque sale parejo en las tres direcciones medidas.
- El flujo de la página con un three.js simulado y un visor falso: 125 comprobaciones. Cubre el foco al mirar cada tarjeta y al cielo, el iris, el respaldo si el sombreador no compila, `?foco=0`, la oferta de sesión al navegador, la página incrustada con la sesión rechazada, y todo lo de la 0.1. De lo nuevo: el giro y los saltos con la palanca (uno por empujón, hacia el lado correcto, sin mover las tarjetas), la viñeta, el plano pintado en el entorno, voltear cada tarjeta por separado y la telemetría.
- Las tres tarjetas dibujadas con las matrices y los uniformes que calcula la página, revisadas a ojo.

**Visto por ti:**

- La 0.2.1 entra a VR abierta desde Netlify, con HTTPS (12 de diciembre de 2026).
- Con la 0.2.2 en el visor: el gatillo voltea la tarjeta que estás mirando, y va estable a 72 cuadros por segundo.
- El plano negro sí abre la exposición, pero muy lento. Mirando zonas menos oscuras el cambio se nota más y mejor que mirando de lleno el plano.
- Con la 0.2.3: la esfera cromada sí refleja el mismo entorno; lo comprobaste arrimándote con los saltos. Refleja el plano negro, que está pintado en el entorno, pero no las tarjetas, que son geometría.
- El aro magenta cae sobre el sol.
- Para moverte te bastan los saltos; teletransporte no hace falta.
- El desenfoque funciona dentro del visor, con three.js de verdad. El foco sigue a la cabeza y no a los ojos, y aun así convence: uno voltea la cabeza hacia lo que mira.
- La exposición sí cambia, pero se nota poco: ese entorno tiene poco contraste. De ahí salió el plano negro.
- La letra de 10 cm, a 2 m, se lee perfecta dentro del visor. En el iPhone habías quedado entre 8 y 10.
- La esfera cromada, de 10 cm de radio, queda muy chica para juzgar el iris con ella.
- El botón de VR de la barra de direcciones aparece con la 0.2.1. Con la página abierta como archivo no hacía nada.
- La 0.2, abierta como archivo directo en el navegador del visor, se recorre en 2D pero no entra a VR ni a passthrough: `NotSupportedError`.

**Sin probar:**

- La tarjeta de 25 m de la 0.2.4 dentro de un visor. Del giro y de la viñeta no tengo tu reporte directo.
- El espacio de referencia movido (giro y saltos) con three.js de verdad: sin visor no hay cómo. Sí revisé en el código de three.js r170 que esas funciones existen y que el espacio se repone al abrir otra sesión.
- Entrar por el botón de VR de la barra de direcciones con la página servida por HTTPS.
- Passthrough desde la dirección HTTPS.
- El rendimiento con más carga. Con tres tarjetas va a 72 cuadros por segundo; cada tarjeta desenfocada hace trece lecturas de textura por pixel, así que con muchas habrá que medir.
- Girar la tarjeta con un pellizco, sin controles. Sin controles tampoco hay giro de la vista.

**Cosas que no sé:**

- Por qué el navegador del visor rechaza la sesión cuando la página se abre como archivo suelto.
- Si alguien más tiene un desenfoque así en el Quest. No lo investigué: la investigación fue sobre iluminación global.
- Qué tan borroso se ve el fondo a 1k dentro del visor. Espero que bastante.
- Cuánta resolución de entorno aguanta el visor. Yo no pasaría de 2k sin cambiar la forma de pintar el fondo.

Las pruebas están en `pruebas/`; cómo correrlas, en su [LEEME](pruebas/LEEME.md).

## Lo que sigue en fotorrealismo

De la investigación sobre iluminación global en el navegador (diciembre de 2026). La ruta que propone, en pasos con interruptor:

| Paso | Qué agrega | Costo esperado en el visor |
| --- | --- | --- |
| 1 | Subir three.js de r170 a r180 y luego a r187 | Casi nada. Cambia el aspecto de lo iluminado por el entorno: hay que recalibrar. |
| 2 | Sol sacado del HDR, como luz direccional con sombra | Un pase de sombra |
| 3 | Sombra de contacto horneada bajo tarjetas y esferas | Casi nada |
| 4 | Cada tarjeta como luz de área con el color promedio de su imagen | Medio |
| 5 | Rejilla de sondas horneada | Bajo |
| 6 | Reflejos de las tarjetas por cubemap con proyección de caja | Una captura al cambiar de muro |

Para los pasos 2 y 3 hace falta un piso, y la escena todavía no lo tiene.

Pendiente por gusto, para después: que la esfera cromada refleje también las tarjetas. Sería un reflejo horneado, tomado una vez desde la esfera y vuelto a tomar solo cuando algo cambie.

Ideas propias, sin posproceso y todavía sin hacer: el velo de deslumbramiento alrededor del sol (se puede hornear en el propio HDR) y un piso real a partir del entorno.

## Referencias

- **PanoPan HDR** (2001), del laboratorio de Paul Debevec en USC ICT: visor de panoramas HDR con autoexposición simulada. [Página del proyecto](https://vgl.ict.usc.edu/Research/hdrtm)
- **rthdribl** (2003), de Masaki Kawase: demo para DirectX 9 con HDR, luz basada en imagen, autoexposición, destellos y desenfoque con forma de iris. [Reseña en flipcode](https://flipcode.com/archives/04-15-2003.shtml) · [reseña en Warp2Search](https://www.warp2search.net/story/real-time-high-dynamic-range-image-based-lighting-v12-dx9-demo/)
- Medir el promedio logarítmico y llevarlo a un valor clave es la receta de Reinhard (2002). Un [informe de curso de 2007](https://faculty.digipen.edu/~gherron/references/References/HDR/RealtimeHDRImageBasedLighting.pdf) la describe aplicada a un visor HDR.
- Foveación y MSAA al cambiar de destino de render: [documentación de Meta sobre foveación en WebXR](https://developers.meta.com/vr/documentation/web/webxr-ffr/). No la leí directo; la tomo de la investigación.

De rthdribl ya están el HDR, la luz basada en imagen, la autoexposición, el Fresnel, el antialias y, desde la 0.2, un desenfoque. Faltan los destellos, el motion blur y la aberración cromática.

## Alcance de la versión 1

Acordado:

- Un mundo con un muro por proyecto, tantos como aguante. Todos a la vista y se puede saltar de uno a otro.
- Cada muro lleva nombre y fecha límite. Si se puede, la etiqueta se adapta a la distancia; si no, basta con que se distinga a unos 50 m aunque no se lea.
- Las imágenes se ven por los dos lados y se leen al derecho desde atrás.
- Los paneles aceptan imágenes, texto y enlaces.
- Se guarda en el visor: almacenamiento del navegador, más un botón de respaldo que cae en Descargas. Se intenta primero con una carpeta real.
- Como opción, la pantalla de la computadora como un panel más.
- Se itera en pasos chicos. El repo vive en GitHub y Netlify lo publica.

Fuera de la versión 1:

- Asistente dentro de la app. Iría por la API, que se paga aparte.
- Segundo cerebro al estilo de Noda u Obsidian.
- Entornos inmersivos a partir de imágenes equirrectangulares de 180° o 360°.

## Límites

- Una página WebXR no puede mostrar una página web viva dentro de la escena inmersiva, hasta donde sé. Un enlace será un panel con vista previa que abre el navegador.
- Guardar en una carpeta real del visor depende de una función del navegador que no he confirmado en el del Quest.
- El almacenamiento del navegador se borra si limpias sus datos. Por eso el respaldo.
- La pantalla de la computadora se puede traer con WebRTC, pero hace falta un servicio de señalización para conectar los dos navegadores, y está por definir. Tampoco se sabe qué tan nítido se leerá el texto ni cuánto retraso habrá.

## Ruta propuesta de la app

Es una propuesta; se ajusta sobre la marcha.

1. **Hecho y visto en el visor:** modo inmersivo, imagen de dos caras, entorno HDR, exposición adaptativa y enfoque. Falta ver ahí el giro de la vista.
2. Importar una imagen desde Descargas y verla en una tarjeta.
3. Guardar y respaldar.
4. Varias tarjetas en un muro; moverlas con el control.
5. Varios muros con etiqueta, y salto entre muros. Para moverse bastan los saltos con la palanca; el teletransporte quedó descartado por ahora.
6. Paneles de texto y de enlace.
7. La pantalla de la computadora como panel.
