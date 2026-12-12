# Reina XR

## Checkpoint — 2026-12-12

Baseline anterior verificada en código: **0.3.2**. Versión **0.3.4** registrada en Git; despliegue en visor confirmado por el operador; validación funcional del cierre y recuperación del borrador confirmada por el operador.

- Repositorio: https://github.com/The-HXS/demokittens.github.io (rama activa `reina-xr`).
- Despliegue: https://demokittens-github-io.netlify.app/ (acceso restringido; conservar privacidad de producción y previews).

## Arquitectura y pruebas

Dashboard inmersivo con cámara, cubo, panel de solicitud y teclado. Flujo: visor → formulario Netlify `reina-xr-requests` → notificación por correo → futura lectura mediante conector autorizado.

Validado durante la sesión por el operador: HTTP 200, dos solicitudes visibles en Netlify y coincidencia de etiqueta y descripción. Notificación por correo configurada y asociación confirmada; entrega de una nueva solicitud por correo aún no validada.

## Pendientes

- 0.3.3: cierre por 120 segundos de inactividad, reinicio al interactuar y autoguardado local al editar. Cierre observado en 0.3.3 y 0.3.4; recuperación del borrador confirmada en 0.3.4. Guardar conserva su comportamiento de cerrar el panel.
- Resolver verificación de la cuenta de correo dedicada. SMS normal funciona; SMS de verificación no se entrega, incluso sin VPN. Causa exacta desconocida. Integración de correo pausada.
- Autorizar el conector de Gmail, enviar una solicitud nueva y comprobar recepción y lectura. No se ha validado el circuito completo.

## Reanudación

Mantener el despliegue privado y la versión funcional. No modificar cámara, cubo ni posición del formulario sin necesidad. Continuar con verificación del temporizador y pruebas de interfaz mientras se resuelve el correo.

Este checkpoint recoge resultados comunicados durante la sesión; no constituye una auditoría independiente del código ni del despliegue. No almacenar credenciales ni datos de solicitudes en este repositorio público.

## Protocolo de trabajo y continuidad

Antes de editar, verificar repositorio, rama activa `reina-xr`, versión en código y estado de archivos. Leer este README y CHANGELOG.md al iniciar una nueva sesión. No usar `main` para cambios de Reina XR. Actualizar el checkpoint y el historial al cerrar una iteración, distinguiendo pruebas confirmadas de pendientes. La versión 0.3.2 fue verificada en código; 0.3.3 abrió y cerró el panel en visor según el operador; duración exacta y recuperación del borrador pendientes. 0.3.4: ausencia de retícula y cierre automático confirmados por el operador; recuperación del borrador confirmada; cronómetro marcó aproximadamente 1:54, iniciado después de la última interacción. Compatible con 120 segundos, sin medición exacta. 

### 0.3.4
Retícula de mirada desactivada temporalmente; ambos controles láser conservados. Navegación por mirada y teletransporte diferidos. Cierre y recuperación del borrador validados funcionalmente; precisión temporal no medida. La selección por mirada como causa de envíos repetidos sigue siendo una hipótesis.

## Evaluación previa de costo-beneficio

Antes de implementar cambios no triviales, evaluar viabilidad, esfuerzo estimado (rango e incertidumbre), dependencias y permisos, beneficio respecto al objetivo y alternativas más simples. Advertir explícitamente si el esfuerzo parece desproporcionado y solicitar decisión de Rey antes de comprometer recursos. Si aparecen bloqueos o el esfuerzo supera lo previsto, detener la escalada y reevaluar con Rey; no continuar por costo hundido. Distinguir estimaciones de hechos verificados. Priorizar el MVP y cambios reversibles.

## Protocolo de timestamps

Al iniciar una nueva sesión de trabajo, tras leer este README, consultar la hora local y registrar un timestamp en la primera respuesta. Repetir al cerrar la sesión y en checkpoints o eventos relevantes cuando aporte trazabilidad; no en cada turno. Usar fecha, hora local de México central y desplazamiento UTC explícito (ISO 8601 en documentación, formato legible en chat). Consultar una fuente temporal disponible; si no se puede verificar, indicarlo y no inventar precisión. Registrar la hora del checkpoint en el README cuando sea verificable, sin confundirla con la hora de un evento anterior. Este protocolo requiere leer la documentación en nuevas sesiones; no implica memoria automática ni ejecución en segundo plano.

## Próximo paso

Evaluar costo-beneficio y privacidad de un archivo persistente ULTIMA_PETICION_DE_REY.md, sin implementar hasta decidir arquitectura y permisos. No publicar solicitudes privadas en este repositorio público.

## Checkpoint de cierre de sesión

Timestamp verificado: `2026-12-12T06:07:21-06:00` (México central).

- Baseline funcional 0.3.4: ausencia de retícula, cierre automático y recuperación del borrador confirmados por Rey en visor. Cronómetro ~1:54, iniciado con retraso; compatible con 120 s, no medición exacta.
- Gmail: integración pausada por verificación SMS; recepción y lectura extremo a extremo pendientes.
- Próxima sesión: leer README y CHANGELOG en `reina-xr`, verificar rama y versión, evaluar costo-beneficio de última petición persistente y alternativas privadas antes de implementar. No repetir pruebas ya confirmadas sin motivo.
- Protocolo de timestamps y evaluación costo-beneficio vigentes. Cierre de sesión sin cambios adicionales de código ni permisos.
