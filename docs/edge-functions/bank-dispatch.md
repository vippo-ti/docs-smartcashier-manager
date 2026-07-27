---
sidebar_position: 14
title: bank-dispatch
---

# `bank-dispatch`

Ejecuta una mutación de banco aprobada (`affiliate` | `update_credentials` | `disaffiliate`) contra el Lambda ViPPO `VIPPO_BANKS_MUTATION_URL` y cierra la fila de `admin_change_requests`. Gestiona N bancos por merchant (afiliación múltiple), a diferencia del banco único legado de `license-update-bank`.

## Endpoint

```
POST /functions/v1/bank-dispatch
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  request_id: string   // id de admin_change_requests (lo único confiado del cliente)
}
```

El payload real se **lee de la fila de la DB**, no del body. Forma del payload almacenado:

```ts
{
  action: 'affiliate' | 'update_credentials' | 'disaffiliate',
  cv_merchant: string,
  cod_banco: string,
  numero_cuenta?: string,
  telefono?: string,
  credentials?: Array<{ credential_key: string; fields: Record<string, string> }>,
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
| 400 | `entity_type '<x>' is not 'merchant_license'` | La fila no es de tipo `merchant_license` |
| 400 | `Invalid payload.action: <x>` | `action` no es `affiliate`/`update_credentials`/`disaffiliate` |
| 404 | `Admin change request not found` | `request_id` inexistente |
| 409 | `environment mismatch: row is 'X', caller is 'Y'` | `admin_change_requests.environment` ≠ `callerEnv` |
| 409 | `Request already completed (idempotent reject)` | Fila ya `completed` |
| 409 | `Request is in terminal state '<rejected\|failed>'` | Estado terminal |
| 409 | `Request status '<x>' is not approvable (must be 'approved' or 'pending_approval')` | No aprobable |
| 409 | `change_type mismatch: row is '<x>', function expects 'bank_change'` | La fila no es `bank_change` |
| 502 / 4xx-5xx upstream | `lambdaData.error_msg` o `Lambda call failed` | Lambda no-2xx o `success !== true` (status: el del Lambda si es 4xx-5xx, si no 502) |
| 500 | error message | Excepción no controlada (marca la fila como `failed`) |

> Nota: a diferencia de `branch-dispatch`/`cashdesk-dispatch`/`cashier-dispatch` (que devuelven las validaciones de `loadApprovableRequest` como HTTP 500 vía el catch general), `bank-dispatch` valida `row.environment !== callerEnv` **dentro** de `loadApprovableRequest` y ese chequeo se propaga como excepción igual que el resto — cae al mismo catch final, pero el helper es compartido (`_shared/admin-change-request.ts`) con todos los `*-dispatch`.

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['operations_manager', 'maintainer']`).
2. Lee `request_id` del body; si falta → 400.
3. **`loadApprovableRequest(svc, request_id, 'bank_change', callerEnv)`**: SELECT `admin_change_requests` por `id`. Valida `row.environment === callerEnv`, `change_type='bank_change'` y `status ∈ {approved, pending_approval}` (idempotencia sobre estados terminales).
4. Valida `row.entity_type === 'merchant_license'` (si no → 400) y `action ∈ {affiliate, update_credentials, disaffiliate}` (si no → 400).
5. **`POST` al Lambda** `envSecret('VIPPO_BANKS_MUTATION_URL', callerEnv)` con header `x-api-key: envSecret('VIPPO_API_KEY', callerEnv)`, enviando `row.payload` **tal cual** (leído de la DB, no del cliente).
6. **Si falla** (`!ok || success !== true`):
   - `markRequestFailed(svc, request_id, lambdaData)` → UPDATE fila a `status='failed'`.
   - Audit `bank.<action>.failed` (`entity_type: 'license'`, `entity_id: cv_merchant`, `metadata: { request_id, cv_merchant, cod_banco, payload, upstream_status, upstream_body }`).
   - Return con status del Lambda (4xx-5xx) o 502.
7. **Si OK**:
   - `markRequestCompleted(svc, request_id, lambdaData)` → UPDATE fila a `status='completed'`.
   - Audit `bank.<action>` (`entity_type: 'license'`, `entity_id: cv_merchant`, `metadata: { request_id, cv_merchant, cod_banco, reason, no_op }`).
8. Return `lambdaData` (200).
9. En el `catch` final, si ya había `request_id`, intenta `markRequestFailed(svc, request_id, { error: msg })` (best-effort).

**Acciones de audit emitidas:** `bank.affiliate`, `bank.update_credentials`, `bank.disaffiliate` (y la variante `.failed` de cada una).

## Source

[`supabase/functions/bank-dispatch/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/bank-dispatch/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/bank-dispatch \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id`; `action`, `cv_merchant`, `cod_banco`, `credentials`, etc. se leen de la fila `admin_change_requests`.
- `entity_id` del row de audit **es** el `cv_merchant` (no un UUID de `licenses`), igual que en `license-set-status`.
- La lectura de bancos afiliados va por [`banks-list`](./banks-list.md).
- `credentials` es un array (`credential_key` + `fields`) porque un merchant puede tener credenciales distintas por banco afiliado — no confundir con `credential_1`/`credential_2` de `license-register-activate`, que es el modelo legado de banco único.
