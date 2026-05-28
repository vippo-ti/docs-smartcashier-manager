---
sidebar_position: 10
title: cashdesk-dispatch
---

# `cashdesk-dispatch`

Ejecuta una mutación de caja aprobada (`set_status` | `remove` | `change_terminal` | `reset_attempts`) contra el Lambda ViPPO `VIPPO_CASHDESK_MUTATION_URL` y cierra la fila de `admin_change_requests`.

## Endpoint

```
POST /functions/v1/cashdesk-dispatch
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  request_id: string   // id de admin_change_requests (lo único confiado del cliente)
}
```

El payload real se **lee de la fila de la DB**, no del body. Forma del payload almacenado:

```ts
{
  action: 'set_status' | 'remove' | 'change_terminal' | 'reset_attempts',
  cv_merchant: string,
  id_caja?: string,
  terminal?: string,
  new_status?: 'Activo' | 'Suspendido' | 'Bloqueado',
  new_terminal?: string,
  reason: string
}
```

## Response (200)

```ts
// el JSON crudo del Lambda upstream (lambdaData), pasa tal cual
Record<string, unknown>
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'cashdesk'` | La fila no es de tipo `cashdesk` |
| 400 | `Invalid payload.action: <x>` | `action` fuera del set permitido |
| 500 | `Admin change request not found` | `request_id` inexistente |
| 500 | `change_type mismatch: row is '<x>', function expects 'cashdesk_change'` | La fila no es `cashdesk_change` |
| 500 | `Request already completed (idempotent reject)` | Fila ya `completed` |
| 500 | `Request is in terminal state '<rejected\|failed>'` | Estado terminal |
| 500 | `Request status '<x>' is not approvable (must be 'approved' or 'pending_approval')` | No aprobable |
| 502 / 4xx-5xx upstream | `lambdaData.error_msg` o `Lambda call failed` | Lambda no-2xx o `success !== true` (status: el del Lambda si es 4xx-5xx, si no 502) |
| 500 | error message | Excepción no controlada (marca la fila como `failed`) |

> Nota: las validaciones de `loadApprovableRequest` se lanzan como excepción y caen al `catch` final → HTTP **500**.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer']`).
2. Lee `request_id` del body; si falta → 400.
3. **`loadApprovableRequest(svc, request_id, 'cashdesk_change')`**: SELECT `admin_change_requests` por `id`. Valida `change_type='cashdesk_change'` y `status ∈ {approved, pending_approval}`.
4. Valida `row.entity_type === 'cashdesk'` (si no → 400) y `action ∈ {set_status, remove, change_terminal, reset_attempts}` (si no → 400).
5. **Construye `upstreamBody`** desde el payload de la DB (no lo reenvía tal cual): siempre `{ action, cv_merchant, reason: reason ?? '' }`; añade `id_caja` / `terminal` si existen; añade `new_status` solo si `action === 'set_status'`; añade `new_terminal` solo si `action === 'change_terminal'`.
6. **`POST` al Lambda** `VIPPO_CASHDESK_MUTATION_URL` con header `x-api-key: VIPPO_API_KEY` y `upstreamBody`.
7. **Si falla** (`!ok || success !== true`):
   - `markRequestFailed(svc, request_id, lambdaData)` → UPDATE fila a `status='failed'`.
   - Audit `cashdesk.<action>.failed` (`entity_type: 'cashdesk'`, `entity_id: row.entity_id`, `metadata: { request_id, cv_merchant, id_caja, terminal, payload, upstream_status, upstream_body }`).
   - Return con status del Lambda (4xx-5xx) o 502.
8. **Si OK**:
   - `markRequestCompleted(svc, request_id, lambdaData)` → UPDATE fila a `status='completed'`.
   - Audit `cashdesk.<action>` con `old_data` / `new_data` derivados por `action`:
     - `set_status` / `remove` → `{ estatus_caja: data.old_status }` / `{ estatus_caja: data.new_status }`
     - `change_terminal` → `{ terminal: data.old_terminal }` / `{ terminal: data.new_terminal }`
     - `reset_attempts` → `{ intentos_codigo_caja: data.old_intentos_codigo_caja }` / `{ intentos_codigo_caja: data.new_intentos_codigo_caja }`
   - `metadata: { request_id, cv_merchant, id_caja, terminal, reason, no_op, had_active_session }`.
9. Return `lambdaData` (200).
10. En el `catch` final, si ya había `request_id`, intenta `markRequestFailed(svc, request_id, { error: msg })` (best-effort).

**Acciones de audit emitidas:** `cashdesk.set_status`, `cashdesk.remove`, `cashdesk.change_terminal`, `cashdesk.reset_attempts` (y la variante `.failed` de cada una).

## Source

[`supabase/functions/cashdesk-dispatch/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/cashdesk-dispatch/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/cashdesk-dispatch \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id` del cliente; `action`, `id_caja`, `new_status`, etc. se leen de la fila `admin_change_requests`.
- Cajas son entidades **Trebol-owned** (`parametros_cajamerchant`); `change_type='cashdesk_change'`, `entity_type='cashdesk'` (migración 012).
- A diferencia de `branch-dispatch` / `cashier-dispatch`, esta función **reconstruye** el cuerpo enviado al Lambda en vez de reenviar `row.payload` tal cual.
- Los campos `no_op` y `had_active_session` del audit provienen del Lambda upstream.
- La lectura de cajas va por [`cashdesks-list`](./cashdesks-list.md).
