# Reina XR

## Checkpoint — 2026-12-12

Baseline reportada: **0.3.2**.

- Repositorio: https://github.com/The-HXS/demokittens.github.io (rama activa `reina-xr`).
- Despliegue: https://demokittens-github-io.netlify.app/ (acceso restringido; conservar privacidad de producción y previews).

## Arquitectura y pruebas

Dashboard inmersivo con cámara, cubo, panel de solicitud y teclado. Flujo: visor → formulario Netlify `reina-xr-requests` → notificación por correo → futura lectura mediante conector autorizado.

Validado durante la sesión por el operador: HTTP 200, dos solicitudes visibles en Netlify y coincidencia de etiqueta y descripción. Notificación por correo configurada y asociación confirmada; entrega de una nueva solicitud por correo aún no validada.

## Pendientes

- Verificar en código si existe cierre automático del panel. Especificación acordada: 120 segundos de inactividad, reinicio del contador al interactuar, autoguardado del borrador, cierre exclusivo del panel y duración configurable en una iteración posterior. No se considera implementada hasta verificarla.
- Resolver verificación de la cuenta de correo dedicada. SMS normal funciona; SMS de verificación no se entrega, incluso sin VPN. Causa exacta desconocida. Integración de correo pausada.
- Autorizar el conector de Gmail, enviar una solicitud nueva y comprobar recepción y lectura. No se ha validado el circuito completo.

## Reanudación

Mantener el despliegue privado y la versión funcional. No modificar cámara, cubo ni posición del formulario sin necesidad. Continuar con verificación del temporizador y pruebas de interfaz mientras se resuelve el correo.

Este checkpoint recoge resultados comunicados durante la sesión; no constituye una auditoría independiente del código ni del despliegue. No almacenar credenciales ni datos de solicitudes en este repositorio público.

## Protocolo de trabajo y continuidad

Antes de editar, verificar repositorio, rama activa `reina-xr`, versión en código y estado de archivos. Leer este README y CHANGELOG.md al iniciar una nueva sesión. No usar `main` para cambios de Reina XR. Actualizar el checkpoint y el historial al cerrar una iteración, distinguiendo pruebas confirmadas de pendientes. La versión 0.3.2 es reportada, no verificada en código todavía.
