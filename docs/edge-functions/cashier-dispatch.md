---
sidebar_position: 11
title: cashier-dispatch
---

# `cashier-dispatch`

Ejecuta una mutación de cajero aprobada (`create` | `update` | `deactivate` | `reset_password`) contra el Lambda ViPPO `VIPPO_CASHIER_MUTATION_URL` y cierra la fila de `admin_change_requests`. El `password` nunca se loggea ni se devuelve en claro.

## Endpoint

```
POST /functions/v1/cashier-dispatch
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
  action: 'create' | 'update' | 'deactivate' | 'reset_password',
  cv_merchant: string,
  // create
  branchCommerce?: string,
  userName?: string,
  password?: string,        // texto encriptado por la capa cliente — NUNCA se loggea
  firstName?: string,
  lastName?: string,
  phone?: string,
  email?: string,
  rolName?: string,
  // update / deactivate / reset_password
  user_id?: number,
  rolId?: number,
  sucursalId?: number,
  reason: string
}
```

## Response (200)

```ts
// el JSON crudo del Lambda upstream, sanitizado: si trae `password`, se reemplaza por '<redacted>'
Record<string, unknown>
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'cashier'` | La fila no es de tipo `cashier` |
| 400 | `Invalid payload.action: <x>` | `action` fuera del set permitido |
| 500 | `Admin change request not found` | `request_id` inexistente |
| 500 | `change_type mismatch: row is '<x>', function expects 'cashier_change'` | La fila no es `cashier_change` |
| 500 | `Request already completed (idempotent reject)` | Fila ya `completed` |
| 500 | `Request is in terminal state '<rejected\|failed>'` | Estado terminal |
| 500 | `Request status '<x>' is not approvable (must be 'approved' or 'pending_approval')` | No aprobable |
| 502 / 4xx-5xx upstream | `lambdaData.error_msg` o `Lambda call failed` | Lambda no-2xx o `success !== true` (status: el del Lambda si es 4xx-5xx, si no 502) |
| 500 | error message | Excepción no controlada (marca la fila como `failed`) |

> Nota: las validaciones de `loadApprovableRequest` se lanzan como excepción y caen al `catch` final → HTTP **500**.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer']`).
2. Lee `request_id` del body; si falta → 400.
3. **`loadApprovableRequest(svc, request_id, 'cashier_change')`**: SELECT `admin_change_requests` por `id`. Valida `change_type='cashier_change'` y `status ∈ {approved, pending_approval}`.
4. Valida `row.entity_type === 'cashier'` (si no → 400) y `action ∈ {create, update, deactivate, reset_password}` (si no → 400).
5. **`POST` al Lambda** `VIPPO_CASHIER_MUTATION_URL` con header `x-api-key: VIPPO_API_KEY`, enviando `row.payload` **tal cual** (el Lambda conoce el shape por acción).
6. Construye `safePayload` = copia de `row.payload` con `password` → `'<redacted>'` (si existe). Este es el payload que se escribe en audit, nunca el original.
7. **Si falla** (`!ok || success !== true`):
   - `markRequestFailed(svc, request_id, lambdaData)` → UPDATE fila a `status='failed'`.
   - Audit `cashier.<action>.failed` (`entity_type: 'cashier'`, `entity_id: row.entity_id`, `metadata: { request_id, cv_merchant, payload: safePayload, upstream_status, upstream_body }`).
   - Return con status del Lambda (4xx-5xx) o 502.
8. **Si OK**:
   - `markRequestCompleted(svc, request_id, lambdaData)` → UPDATE fila a `status='completed'`.
   - Audit `cashier.<action>` (`entity_type: 'cashier'`, `entity_id: row.entity_id`, `metadata: { request_id, cv_merchant, user_id, payload: safePayload, reason, no_op }`).
9. **Sanitiza la respuesta**: copia de `lambdaData` con `password` → `'<redacted>'` (si existe) antes de devolverla al cliente.
10. Return respuesta sanitizada (200).
11. En el `catch` final, si ya había `request_id`, intenta `markRequestFailed(svc, request_id, { error: msg })` (best-effort).

**Acciones de audit emitidas:** `cashier.create`, `cashier.update`, `cashier.deactivate`, `cashier.reset_password` (y la variante `.failed` de cada una).

## Source

[`supabase/functions/cashier-dispatch/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/cashier-dispatch/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/cashier-dispatch \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id` del cliente; el payload (incluido `password`) se lee de la fila `admin_change_requests`.
- **`password` nunca se expone**: se redacta a `'<redacted>'` tanto en el audit log (`payload`) como en la respuesta al cliente. El valor original solo viaja al Lambda upstream.
- Cajeros son entidades **Trebol-owned** (`openbanking_users`); `change_type='cashier_change'`, `entity_type='cashier'` (migración 012).
- La lectura de cajeros va por [`cashiers-list`](./cashiers-list.md).
