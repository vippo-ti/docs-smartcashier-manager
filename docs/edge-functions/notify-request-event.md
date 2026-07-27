---
sidebar_position: 22
title: notify-request-event
---

# `notify-request-event`

Envía el email transaccional apropiado cuando una `license_requests` pasa por una transición de estado (`created` / `reviewed` / `completed` / `rejected`). El cliente invoca esta función **fire-and-forget** después de mutar el estado del request — **nunca confía en el body del cliente para resolver destinatario**, la edge function lo lee de la DB.

## Endpoint

```
POST /functions/v1/notify-request-event
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- **Roles permitidos**: cualquiera autenticado y activo. La edge function no aplica `requireRole` propio — el caller ya pasó los gates del workflow (`seller` / `commercial_manager` / `operations_manager` / `maintainer`).
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  request_id: string,   // UUID
  event: "created" | "reviewed" | "completed" | "rejected"
}
```

## Response (200)

```ts
{
  ok: true,
  sent: number,             // emails enviados OK
  reason?: "no_recipients", // si el resolver no devolvió destinatarios
  errors?: string[]         // hasta 5 errores (formato "email: mensaje")
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | zod issues (`request_id` / `event`) | Body inválido |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 404 | `Request not found` | No existe `license_requests.id = request_id` |
| 409 | `Request environment 'qa' does not match caller 'prod'` | El row es de otro environment |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`** + **Auth** (sin `requireRole`).
2. **zod parse** del body.
3. **SELECT** `id, request_type, status, merchant_name, identification, requested_by, rejection_reason, environment` de `license_requests` por `id`.
4. **Si no existe** → 404. **Si `row.environment !== callerEnv`** → 409.
5. **`resolveRecipients(event, requestedBy)`** — switch sobre el evento:
   - `created` → todos los `commercial_manager` activos.
   - `reviewed` → todos los `operations_manager` activos.
   - `completed` / `rejected` → el `requested_by` original (si sigue activo).
6. **Si no hay recipients** → audit `request.notify.<event>` con `reason: 'no_recipients', sent: 0` y return `{ ok: true, sent: 0, reason: 'no_recipients' }`.
7. **`dispatchEmail(event, args)`** elige el template según el evento y envía a cada recipient (best-effort; los fallos se acumulan):
   - `created` → `sendRequestPendingReviewEmail`
   - `reviewed` → `sendRequestPendingApprovalEmail`
   - `completed` → `sendRequestCompletedEmail`
   - `rejected` → `sendRequestRejectedEmail`
8. **Audit** `request.notify.<event>` con `metadata: { reason, sent, errors: errors.slice(0, 5) }`.
9. Return `{ ok: true, sent, errors }`.

## Source

[`supabase/functions/notify-request-event/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/notify-request-event/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/notify-request-event \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid>","event":"reviewed"}'
```

## Notas

- **Patrón fire-and-forget**: la respuesta al cliente no se bloquea por errores individuales de email. Si un `commercial_manager` no recibe el aviso porque su buzón rebota, los demás sí lo reciben, y la request del cliente retorna 200 igual.
- **Conflicto de environment**: si el row es de `qa` y el caller está en `prod` (o viceversa), se rechaza con 409 antes de enviar nada — previene el envío cruzado.
- **No crea filas en `feedback_notifications`**: este flujo es solo email. La notificación in-app (campana) la cubre `notify-broadcast` (mensajes manuales) y los triggers de feedback (transición de estado del feedback mismo).
- **Reusa los templates de `_shared/email-notifications.ts`** — los mismos que se usan en el flujo clásico de `license_requests`.
