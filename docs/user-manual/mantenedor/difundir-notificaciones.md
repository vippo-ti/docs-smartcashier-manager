---
sidebar_position: 9
title: Difundir notificaciones
---

# Difundir notificaciones (broadcast)

## Objetivo

Enviar un **anuncio puntual** a uno o más usuarios / roles desde el panel de Maintainer. Aparece en la campana de notificaciones in-app del destinatario (mismo bell que las notificaciones de feedback), con un link opcional hacia una ruta interna del frontend.

Casos típicos: aviso de mantenimiento programado,recordatorio de deadline, mensaje operativo a un grupo específico.

## Pre-requisitos

- Cuenta activa con rol `maintainer`. La pantalla `/admin/broadcast` (botón **"Difundir notificación"** en el menú lateral) está restringida a Maintainer.

## Pasos

### 1. Abrir Difundir notificación

Click en **"Difundir notificación"** en el menú lateral, o navega a `/admin/broadcast`.

> _Captura pendiente: formulario de broadcast._

### 2. Completar el formulario

| Campo | Notas |
|-------|-------|
| **Mensaje** | 1 a 2000 caracteres. Se muestra tal cual en la notificación. |
| **Destinatarios** | Marca roles (seller / commercial_manager / operations_manager / maintainer) y/o usuarios específicos. Al menos uno. |
| **Link in-app** (opcional) | Ruta del frontend a la que lleva el botón "Ir" de la notificación. Debe estar en la lista permitida (rutas reales de la app: `/dashboard`, `/admin/scheduled-reports`, `/qa`, `/feedback`, etc.). |
| **Etiqueta del link** | Texto del botón. Requerido si llenaste **Link in-app**. |

:::tip
Si no querés link, dejá ambos campos vacíos — la notificación queda solo con el mensaje.
:::

### 3. Enviar

Click **"Difundir"**. La función `notify-broadcast` valida todo, resuelve los destinatarios activos, inserta las filas en `feedback_notifications` (con `type='broadcast'`) y emite audit `notification.broadcast.sent`.

Verás el toast **"Notificación enviada a N destinatarios"**.

## Dónde aparece

- En el bell de notificaciones del header del frontend (esquina superior derecha).
- En la lista "Notificaciones" dentro del panel de Feedback.
- Realtime: si el destinatario tiene la app abierta, aparece al instante vía Supabase Realtime sobre `feedback_notifications`.

## Restricciones

- Máximo 2000 caracteres de mensaje.
- El `link_path` debe estar en la allow-list de `_shared/routes.ts`. Si necesitás una ruta nueva, agregala primero al helper — sino la edge function rechaza el body con 400.
- Solo `maintainer` puede enviar. Los demás roles no ven la pantalla.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Mensaje requerido" | Dejaste el mensaje vacío | Escribí al menos 1 carácter. |
| "Máximo 2000 caracteres" | Mensaje demasiado largo | Recortá el texto. |
| "Selecciona al menos un destinatario (rol o usuario)" | No marcaste ningún rol ni usuario | Marcá al menos uno. |
| "link_path no esta en la lista de rutas permitidas" | La ruta no está en la allow-list | Usá una ruta válida (ej. `/dashboard`) o pedí que se agregue a `_shared/routes.ts`. |
| "link_label requerido cuando hay link_path" | Llenaste link pero no etiqueta | Completá la etiqueta del botón. |
| No aparece "Difundir notificación" en el menú | Tu rol no es Maintainer | Esta sección está restringida a Maintainer. |

## Siguiente

→ [Matriz de pruebas QA](./matriz-qa.md) (volver al inicio del manual Maintainer desde el menú lateral).
