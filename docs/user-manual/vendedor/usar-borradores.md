---
sidebar_position: 4
title: Usar borradores
---

# Guardar y recuperar borradores

## Objetivo

No perder los datos de un formulario a medio llenar. Los borradores se sincronizan entre tabs y entre sesiones.

## Pre-requisitos

- Estar dentro del formulario `/licenses/new` con datos parcialmente llenos.

## Pasos para guardar

### 1. Click en "Guardar borrador"

Botón en la parte inferior del form (al lado de "Crear solicitud"). Abre un modal pequeño.

> _Captura pendiente: modal "Guardar borrador" con campo de título._

### 2. Asignar un título

Ejemplo: `"Tienda Mar - 2026-05-06"`. El título es solo para que tú lo identifiques.

### 3. Click en "Guardar"

- El borrador se guarda en la tabla `license_request_drafts`.
- Recibes un toast: "Borrador guardado".
- El form **no se limpia** — puedes seguir editando.

## Pasos para recuperar

### 1. Abrir el panel de borradores

En la página `/licenses/new` hay un panel lateral derecho llamado "Mis borradores".

### 2. Click en el borrador

El form se rellena con los datos guardados.

> ⚠️ Los campos sensibles (contraseña administrativa, API key) **no se guardan** en el borrador por seguridad. Tendrás que llenarlos de nuevo antes de enviar.

### 3. Editar y enviar

Puedes seguir editando y luego:
- **Crear solicitud** (envía la solicitud y el borrador queda como historial).
- **Eliminar borrador** (botón rojo en el panel).

## Cross-tab y cross-device

Si tienes la app abierta en dos tabs/dispositivos:
- Guardar un borrador en uno aparece automáticamente en el otro (vía Supabase Realtime).
- Eliminarlo en uno lo quita en todos.

## Limitaciones

- Cada vendedor solo ve **sus propios** borradores.
- Los borradores **no caducan** automáticamente. Limpia manualmente los que ya no uses.
- El número de borradores no tiene límite duro, pero sé razonable (10-20 max).

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Error al guardar borrador" | Sesión expirada o conexión caída | Cerrar sesión y volver a entrar. |
| "Borrador no encontrado" | Otro tab lo eliminó | Refrescar la lista. |

## Siguiente

→ [FAQ del Vendedor](./faq.md)
