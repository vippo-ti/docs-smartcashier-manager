---
sidebar_position: 6
title: license-set-status
---

# `license-set-status`

Cambia el estado de una licencia (`parametros_merchant.estatus_merchant` en Trebol) vía el workflow `admin_change_requests`. Reemplaza el flujo de una sola dirección de `license-suspend` con una máquina de estados completa: `Activo ↔ Suspendido`, `Activo`/`Suspendido` → `Bloqueado`, `Sin activar` → `Bloqueado`. Llama al API ViPPO (`VIPPO_LICENSE_STATUS_URL`) y actualiza el espejo `licenses`.

## Endpoint

```
POST /functions/v1/license-set-status
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  request_id: string   // id de admin_change_requests (trust boundary)
}
```

Todo lo demás (`cv_merchant`, `new_status`, `reason`) se lee del row de `admin_change_requests`, nunca del body.

## Response (200)

```ts
{
  license_id: string,
  cv_merchant: string,
  old_status: string,   // estado Supabase previo
  new_status: string,   // estado Supabase nuevo (mapeado de Trebol)
  no_op: boolean        // true si la lambda reportó no_op
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'merchant_license'` | Request apunta a otra entidad |
| 400 | `Invalid payload.new_status: <x>` | `new_status` no es `Activo`/`Suspendido`/`Bloqueado` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 404 | `License with cv_merchant=<x> not found` | No hay espejo en `licenses` |
| 404 | `Admin change request not found` | `request_id` inexistente |
| 409 | `Request already completed (idempotent reject)` | Row ya `completed` |
| 409 | `Request is in terminal state '<x>'` | Row `rejected`/`failed` |
| 409 | `Request status '<x>' is not approvable ...` | No está `approved`/`pending_approval` |
| 409 | `change_type mismatch: ...` | `change_type` ≠ `status_change` |
| 500 | `License lookup failed: <msg>` | Error DB en SELECT |
| 502 | `<error_msg>` / `Lambda call failed` | API ViPPO devolvió no-2xx o `success≠true` |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer'])**.
2. **Valida** `request_id` en body.
3. **`loadApprovableRequest(request_id, 'status_change')`**: SELECT `admin_change_requests` por `id`; valida `change_type='status_change'` y status approvable (`approved` o `pending_approval`). Verifica `entity_type='merchant_license'`.
4. Lee `payload.new_status` + `payload.reason` del row. Valida `new_status ∈ {Activo, Suspendido, Bloqueado}`.
5. **SELECT** `licenses` por `cv_merchant` (`= entity_id`): `id, status, merchant_name` con `.maybeSingle()`.
6. **`POST VIPPO_LICENSE_STATUS_URL`** (header `x-api-key: VIPPO_API_KEY`) con body:
   ```json
   { "cv_merchant": "<id>", "new_status": "Activo", "reason": "..." }
   ```
   Si no-2xx o `success≠true` → `markRequestFailed` + audit `license.status_change.failed`. Return código upstream (o 502).
7. **UPDATE** `licenses` mapeando Trebol→Supabase (`Sin activar`→`pending_activation`, `Activo`→`active`, `Suspendido`→`suspended`, `Bloqueado`→`blocked`):
   ```sql
   UPDATE licenses
   SET status=$newStatus, updated_by=$caller, updated_at=now()
   WHERE id=$license_id
   ```
   Si falla, se loguea a stderr pero **no** falla la respuesta (Trebol ya mutó).
8. **`markRequestCompleted(request_id, lambdaData)`** → row a `completed`.
9. **Audit log**:
   ```ts
   {
     action: 'license.status_changed',
     entity_type: 'license',
     entity_id: license.id,
     old_data: { status: oldSupabaseStatus },
     new_data: { status: newSupabaseStatus },
     metadata: { request_id, cv_merchant, trebol_old, trebol_new, reason, no_op }
   }
   ```
10. Return `{ license_id, cv_merchant, old_status, new_status, no_op }`.

En cualquier excepción tras conocer `request_id`, se hace `markRequestFailed` best-effort antes del 500.

## Source

[`supabase/functions/license-set-status/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-set-status/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-set-status \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: el único dato del cliente que se confía es `request_id`. `cv_merchant`, `new_status` y `reason` salen del row de `admin_change_requests`.
- El espejo Supabase es **eventual**: si la lambda muta Trebol pero el UPDATE local falla, la request se marca `completed` igual y el desfase queda solo en stderr.
- `entity_id` del row **es** el `cv_merchant` (no un UUID de `licenses`).
