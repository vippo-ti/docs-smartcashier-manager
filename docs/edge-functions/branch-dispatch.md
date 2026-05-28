---
sidebar_position: 9
title: branch-dispatch
---

# `branch-dispatch`

Ejecuta una mutación de sucursal aprobada (`upsert` | `deactivate`) contra el Lambda ViPPO `VIPPO_BRANCH_MUTATION_URL` y cierra la fila de `admin_change_requests`.

## Endpoint

```
POST /functions/v1/branch-dispatch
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

El payload real (`action`, `cv_merchant`, datos de sucursal, `reason`) **se lee de la fila de la DB**, no del body. Forma del payload almacenado:

```ts
{
  action: 'upsert' | 'deactivate',
  cv_merchant: string,
  branch_id?: number,
  sucursal?: string,
  telefono?: string,
  rif?: string,
  tipo_cierre?: string,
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
| 400 | `entity_type '<x>' is not 'branch'` | La fila no es de tipo `branch` |
| 400 | `Invalid payload.action: <x>` | `action` no es `upsert`/`deactivate` |
| 500 | `Admin change request not found` | `request_id` inexistente |
| 500 | `change_type mismatch: row is '<x>', function expects 'branch_change'` | La fila no es `branch_change` |
| 500 | `Request already completed (idempotent reject)` | Fila ya `completed` |
| 500 | `Request is in terminal state '<rejected\|failed>'` | Estado terminal |
| 500 | `Request status '<x>' is not approvable (must be 'approved' or 'pending_approval')` | No aprobable |
| 502 / 4xx-5xx upstream | `lambdaData.error_msg` o `Lambda call failed` | Lambda no-2xx o `success !== true` (status: el del Lambda si es 4xx-5xx, si no 502) |
| 500 | error message | Excepción no controlada (marca la fila como `failed`) |

> Nota: las validaciones de `loadApprovableRequest` (no encontrada, change_type, estado) se lanzan como excepción y caen al `catch` final → HTTP **500**.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer']`).
2. Lee `request_id` del body; si falta → 400.
3. **`loadApprovableRequest(svc, request_id, 'branch_change')`**: SELECT `admin_change_requests` por `id`. Valida `change_type='branch_change'` y `status ∈ {approved, pending_approval}` (idempotencia sobre estados terminales).
4. Valida `row.entity_type === 'branch'` (si no → 400) y `action ∈ {upsert, deactivate}` (si no → 400).
5. **`POST` al Lambda** `VIPPO_BRANCH_MUTATION_URL` con header `x-api-key: VIPPO_API_KEY`, enviando `row.payload` **tal cual** (leído de la DB, no del cliente).
6. **Si falla** (`!ok || success !== true`):
   - `markRequestFailed(svc, request_id, lambdaData)` → UPDATE fila a `status='failed'`, `external_response=lambdaData`.
   - Audit `branch.<action>.failed` (`entity_type: 'branch'`, `entity_id: row.entity_id`, `metadata: { request_id, cv_merchant, payload, upstream_status, upstream_body }`).
   - Return con status del Lambda (4xx-5xx) o 502.
7. **Si OK**:
   - `markRequestCompleted(svc, request_id, lambdaData)` → UPDATE fila a `status='completed'`, `external_response=lambdaData`.
   - Audit `branch.<action>` (`entity_type: 'branch'`, `entity_id: row.entity_id`, `metadata: { request_id, cv_merchant, branch_id, sucursal, mode, reason, no_op }`).
8. Return `lambdaData` (200).
9. En el `catch` final, si ya había `request_id`, intenta `markRequestFailed(svc, request_id, { error: msg })` (best-effort, errores tragados).

**Acciones de audit emitidas:** `branch.upsert`, `branch.deactivate`, `branch.upsert.failed`, `branch.deactivate.failed`.

## Source

[`supabase/functions/branch-dispatch/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/branch-dispatch/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/branch-dispatch \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id` del cliente; `action`, `cv_merchant` y el resto del payload se leen de la fila `admin_change_requests`.
- Sucursales son entidades **Trebol-owned** (`sucursales_cobromovil`); esta función es un mutador con `change_type='branch_change'` y `entity_type='branch'` (migración 012).
- El `reason` del audit OK sale de `row.payload.reason`; el campo `mode` del audit proviene de `lambdaData.mode` (lo define el Lambda upstream).
- La lectura de sucursales va por [`branches-list`](./branches-list.md).
