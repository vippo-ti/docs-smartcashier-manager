---
sidebar_position: 3
title: Aprobar o rechazar
---

# Aprobar o rechazar una revisión

## Objetivo

Decidir si una solicitud avanza al siguiente paso del workflow (Operaciones) o se rechaza.

## Pre-requisitos

- Estar en `/requests/:id` con una solicitud en estado `pending_review`.

## Abrir el modal de revisión

### 1. Click en "Revisar solicitud"

En `/requests/:id` la parte superior derecha tiene un **único** botón **"Revisar solicitud"**. No hay botones separados de aprobar/rechazar en la página.

> _Captura pendiente: botón "Revisar solicitud"._

### 2. Se abre el modal "Revisar solicitud"

Dentro del modal verás:

- Un resumen del merchant (o de la licencia objetivo en `add_boxes`).
- Un campo de **Notas (opcional)** — se persisten en `review_notes` y son visibles para Operaciones.

En el footer del modal hay **dos botones**: **"Aprobar"** (primary) y **"Rechazar"** (danger). El campo de notas es compartido entre ambas acciones.

> Recomendamos siempre dejar nota cuando hay algo destacable: "Cliente VIP", "Verificado con vendedor por teléfono", etc.

## Aprobar (pasar a Operaciones)

Click en **"Aprobar"** dentro del modal:

- La solicitud pasa a `pending_approval`.
- Se registran `reviewed_by`, `reviewed_at`, `review_notes`.
- Toast verde: **"Solicitud aprobada — pasa a Operaciones"**.
- La solicitud sale de tu bandeja `pending_review`.

## Rechazar

Click en **"Rechazar"** dentro del mismo modal. El texto del cuadro de Notas pasa a usarse como razón del rechazo (campo `rejection_reason`).

> El campo está marcado como **opcional** en la UI — el cliente no exige texto. Aun así, **siempre** deja una razón clara, porque el vendedor sólo ve eso para corregir:
>
> - ❌ "rechazado" (mala razón).
> - ✅ "Falta número de teléfono válido. Reenviar con el dato correcto."
> - ✅ "Cliente con cuenta bancaria no aprobada. Usar Banco de Venezuela."

Resultado:

- La solicitud pasa a `rejected`.
- Se registran `rejected_by`, `rejected_at`, `rejection_reason`.
- Toast: **"Solicitud rechazada"**.
- El vendedor verá la razón en el detalle.
- **No se puede revertir.** Si fue error, pide al vendedor que cree una nueva.

## Resultado esperado

| Acción | Estado nuevo | Ver en |
|--------|-------------|--------|
| Aprobar | `pending_approval` | Bandeja de Operaciones |
| Rechazar | `rejected` | Solo en historial (puedes filtrar por estado) |

## Auditoría

Cada acción queda registrada en `audit_log` con:

- `user_id`: tu ID
- `user_role`: `commercial_manager`
- `action`: `request.reviewed` o `request.rejected`
- `entity_id`: ID de la solicitud
- `metadata.notes`: tus notas

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "El estado de la solicitud cambió" | Otro Comercial la procesó antes | Refrescar la página. |
| "No autorizado" | Tu cuenta fue desactivada | Contactar Maintainer. |
| "Error al procesar la solicitud" | Falla genérica al guardar | Revisar conexión y reintentar. |

## Siguiente

→ [FAQ Gerencia Comercial](./faq.md)
