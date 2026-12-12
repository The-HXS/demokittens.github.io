# Reina XR

## Checkpoint — 2026-12-12

Baseline anterior verificada en código: **0.3.2**. Versión **0.3.4** registrada en Git; despliegue en visor confirmado por el operador; validación parcial.

- Repositorio: https://github.com/The-HXS/demokittens.github.io (rama activa `reina-xr`).
- Despliegue: https://demokittens-github-io.netlify.app/ (acceso restringido; conservar privacidad de producción y previews).

## Arquitectura y pruebas

Dashboard inmersivo con cámara, cubo, panel de solicitud y teclado. Flujo: visor → formulario Netlify `reina-xr-requests` → notificación por correo → futura lectura mediante conector autorizado.

Validado durante la sesión por el operador: HTTP 200, dos solicitudes visibles en Netlify y coincidencia de etiqueta y descripción. Notificación por correo configurada y asociación confirmada; entrega de una nueva solicitud por correo aún no validada.

## Pendientes

- 0.3.3: cierre por 120 segundos de inactividad, reinicio al interactuar y autoguardado local al editar. Cierre observado en 0.3.3 y 0.3.4; recuperación del borrador pendiente. Guardar conserva su comportamiento de cerrar el panel.
- Resolver verificación de la cuenta de correo dedicada. SMS normal funciona; SMS de verificación no se entrega, incluso sin VPN. Causa exacta desconocida. Integración de correo pausada.
- Autorizar el conector de Gmail, enviar una solicitud nueva y comprobar recepción y lectura. No se ha validado el circuito completo.

## Reanudación

Mantener el despliegue privado y la versión funcional. No modificar cámara, cubo ni posición del formulario sin necesidad. Continuar con verificación del temporizador y pruebas de interfaz mientras se resuelve el correo.

Este checkpoint recoge resultados comunicados durante la sesión; no constituye una auditoría independiente del código ni del despliegue. No almacenar credenciales ni datos de solicitudes en este repositorio público.

## Protocolo de trabajo y continuidad

Antes de editar, verificar repositorio, rama activa `reina-xr`, versión en código y estado de archivos. Leer este README y CHANGELOG.md al iniciar una nueva sesión. No usar `main` para cambios de Reina XR. Actualizar el checkpoint y el historial al cerrar una iteración, distinguiendo pruebas confirmadas de pendientes. La versión 0.3.2 fue verificada en código; 0.3.3 abrió y cerró el panel en visor según el operador; duración exacta y recuperación del borrador pendientes. 0.3.4: ausencia de retícula y cierre automático confirmados por el operador; tiempo exacto y recuperación del borrador pendientes. 

### 0.3.4
Retícula de mirada desactivada temporalmente; ambos controles láser conservados. Navegación por mirada y teletransporte diferidos. Verificar cierre a 120 segundos desde la última interacción y recuperación del borrador. La selección por mirada como causa de envíos repetidos sigue siendo una hipótesis.

## Evaluación previa de costo-beneficio

Antes de implementar cambios no triviales, evaluar viabilidad, esfuerzo estimado (rango e incertidumbre), dependencias y permisos, beneficio respecto al objetivo y alternativas más simples. Advertir explícitamente si el esfuerzo parece desproporcionado y solicitar decisión de Rey antes de comprometer recursos. Si aparecen bloqueos o el esfuerzo supera lo previsto, detener la escalada y reevaluar con Rey; no continuar por costo hundido. Distinguir estimaciones de hechos verificados. Priorizar el MVP y cambios reversibles.
