---
sidebar_position: 3
title: Aprobar o rechazar
---

# Aprobar o rechazar una revisión

## Objetivo

Decidir si una solicitud avanza al siguiente paso del workflow (Operaciones) o se rechaza.

## Pre-requisitos

- Estar en `/requests/:id` con una solicitud en estado `pending_review`.

## Aprobar (pasar a Operaciones)

### 1. Click en "Aprobar revisión"

Botón verde en la parte superior derecha del detalle.

> _Captura pendiente: botones Aprobar / Rechazar._

### 2. Se abre el modal de revisión

Tiene un campo de **Notas** (opcional) — se quedan en `review_notes` y son visibles para Operaciones.

> Recomendamos siempre dejar nota cuando hay algo destacable: "Cliente VIP", "Verificado con vendedor por teléfono", etc.

### 3. Click en "Confirmar aprobación"

- La solicitud pasa a `pending_approval`.
- Se registran `reviewed_by`, `reviewed_at`, `review_notes`.
- Recibes toast verde: "Revisión aprobada".
- La solicitud sale de tu bandeja `pending_review`.

## Rechazar

### 1. Click en "Rechazar"

Botón rojo en la parte superior derecha.

### 2. Modal de rechazo

Campo **Razón del rechazo** (obligatorio). Sé específico — el vendedor lo verá:

- ❌ "rechazado" (mala razón).
- ✅ "Falta número de teléfono válido. Reenviar con el dato correcto."
- ✅ "Cliente con cuenta bancaria no aprobada. Usar Banco de Venezuela."

### 3. Click en "Confirmar rechazo"

- La solicitud pasa a `rejected`.
- Se registran `rejected_by`, `rejected_at`, `rejection_reason`.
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
| "Razón del rechazo requerida" | Submitiste rechazo sin texto | Escribir razón clara. |

## Siguiente

→ [FAQ Gerencia Comercial](./faq.md)
