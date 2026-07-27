---
sidebar_position: 21
title: notify-broadcast
---

# `notify-broadcast`

Envía una **notificación broadcast** (mensaje libre del Maintainer) a uno o varios destinatarios, por rol y/o por `user_id` específico. Persistido en la tabla `feedback_notifications` (tipo `'broadcast'`, ver migración `044_broadcast_notifications.sql` y `045_notification_link.sql`) y entregado por la campana in-app de feedback.

## Endpoint

```
POST /functions/v1/notify-broadcast
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: **`maintainer`** (único rol permitido).
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  message: string,            // 1–2000 chars
  recipient_user_ids?: string[],  // UUIDs específicos
  recipient_roles?: ("seller" | "commercial_manager" | "operations_manager" | "maintainer")[],
  link_path?: string | null,  // ruta in-app (debe estar en la allowlist)
  link_label?: string | null  // texto del botón (requerido si link_path)
}
```

**Validación (zod):**

- `message`: trim, min 1 char, max 2000.
- Al menos uno de `recipient_user_ids` o `recipient_roles` debe estar presente y no vacío.
- `link_path` debe pasar `isAllowedRoute` (allowlist de rutas in-app válidas, definida en `_shared/routes.ts`).
- Si hay `link_path`, debe haber `link_label` (≥ 1 char después de trim).

## Response (200)

```ts
{
  ok: true,
  sent: number,           // cantidad de recipients a los que se insertó la notificación
  reason?: "no_active_recipients"   // si no había recipients activos
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `Mensaje requerido` / `Máximo 2000 caracteres` | zod falla en `message` |
| 400 | `Selecciona al menos un destinatario (rol o usuario)` | ni roles ni user_ids |
| 400 | `link_path no esta en la lista de rutas permitidas` | ruta no está en la allowlist |
| 400 | `link_label requerido cuando hay link_path` | falta el label |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido (debe ser maintainer) |
| 500 | `Failed to resolve role recipients: <msg>` / `Failed to resolve user recipients: <msg>` | Error de Postgres al resolver destinatarios |
| 500 | `Failed to insert notifications: <msg>` | Error al insertar filas en `feedback_notifications` |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['maintainer']`).
2. **`Body.safeParse`** con zod → 400 si falla.
3. **`resolveRecipients(svc, userIds, roles)`**:
   - Si `roles` no vacío: `SELECT id FROM profiles WHERE status='active' AND role IN (...)`.
   - Si `userIds` no vacío: `SELECT id FROM profiles WHERE status='active' AND id IN (...)`.
   - Devuelve unión deduplicada.
4. **Si `recipientIds.length === 0`**: emite audit `notification.broadcast.sent` con `resolved: 0, reason: 'no_active_recipients'` y return `{ ok: true, sent: 0, reason: 'no_active_recipients' }`.
5. **Inserta** una fila por destinatario en `feedback_notifications` con `feedback_id: null, type: 'broadcast', message, sender_id: caller.id, link_path, link_label`.
6. **Emite audit log** con `notification.broadcast.sent`, metadata con `message_length`, `requested_roles`, `requested_user_ids`, `link_path`, `link_label`, `resolved: recipientIds.length`.
7. Return `{ ok: true, sent: recipientIds.length }`.

## Source

[`supabase/functions/notify-broadcast/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/notify-broadcast/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/notify-broadcast \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Mantenimiento programado viernes 22:00 VET",
    "recipient_roles": ["commercial_manager", "operations_manager"],
    "link_path": "/admin/scheduled-reports",
    "link_label": "Ver reportes programados"
  }'
```

## Notas

- **No envía emails** — solo inserta en `feedback_notifications`. La entrega al cliente es por **Realtime** (la campana in-app se actualiza vía subscripción Realtime) y persistencia local.
- **`feedback_id` es NULL** en estas filas — son broadcasts sueltos, no atados a un ticket de feedback. La campana muestra los broadcasts con un ícono distinto al de notificaciones de feedback.
- **`isAllowedRoute` whitelist** evita que un maintainer inyecte un link a una ruta maliciosa (XSS via `javascript:`, rutas de otros sistemas, etc.).
- Si se combina `recipient_user_ids` con `recipient_roles`, los duplicados se deduplican (Set).
- **Idempotencia**: cada llamada crea filas nuevas — no hay deduplicación por `message`. Si el caller quiere reenviar el mismo mensaje, debe llamar dos veces (a propósito, para tener auditoría de cada envío).
