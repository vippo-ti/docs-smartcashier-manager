---
sidebar_position: 2
title: Revisar solicitudes
---

# Revisar la bandeja de solicitudes

## Objetivo

Identificar solicitudes en estado `pending_review` para revisarlas y decidir si pasan a aprobación.

## Pre-requisitos

- Tener cuenta activa con rol `commercial_manager` o superior.

## Pasos

### 1. Abrir la bandeja

Click en **"Solicitudes"** en el menú lateral o navega a `/requests`.

### 2. Filtrar por estado `pending_review`

La bandeja muestra todas las solicitudes ordenadas por fecha de creación descendente (más recientes arriba). Para enfocarte solo en las que requieren tu acción:

1. Usa el filtro **"Estado"** y selecciona `pending_review`.
2. Opcionalmente filtra por:
   - **Tipo**: `creation`, `suspension`, `add_boxes`.
   - **Vendedor** (email del creador).

> _Captura pendiente: bandeja con filtros aplicados._

### 3. Identificar prioridades

Por convención:

- 🔴 Solicitudes con > 24h pendientes → atender primero.
- 🟡 Solicitudes con datos faltantes/sospechosos → marcar como rechazadas con razón.
- 🟢 Solicitudes completas y claras → aprobar a `pending_approval`.

### 4. Click en una solicitud

Te lleva a `/requests/:id` con todos los detalles:

- Datos del comercio.
- Vendedor que la creó.
- Permisos API solicitados.
- Banco y cuenta.
- Notas (si hay).

## Resultado esperado

Ver la lista filtrada de solicitudes que requieren tu acción.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "No hay solicitudes" | Bandeja vacía o filtros muy estrictos | Quitar filtros para ver historial. |
| "Sesión expirada" | JWT venció | Cerrar sesión y volver a entrar. |

## Siguiente

→ [Aprobar o rechazar una revisión](./aprobar-rechazar-revision.md)
