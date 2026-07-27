---
sidebar_position: 9
title: license-update-api
---

# `license-update-api`

Update real de permisos API del merchant (toggles por producto, merchant-wide) vía el workflow `admin_change_requests`. Llama al API ViPPO (`VIPPO_LICENSE_UPDATE_URL`, `action='api'`) y registra audit log.

## Endpoint

```
POST /functions/v1/license-update-api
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

El payload se lee del row de `admin_change_requests` (`change_type='api_toggle'`). Forma:

```ts
{
  products: { name: string; enabled: boolean }[],
  reason: string
}
```

## Response (200)

```ts
{
  cv_merchant: string,
  changed: unknown[],   // productos cambiados según la lambda
  total: number         // total reportado por la lambda
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'merchant_license'` | Request apunta a otra entidad |
| 400 | `products is required` | `products` ausente o array vacío |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 404 | `Admin change request not found` | `request_id` inexistente |
| 409 | `Request already completed (idempotent reject)` | Row ya `completed` |
| 409 | `Request is in terminal state '<x>'` | Row `rejected`/`failed` |
| 409 | `Request status '<x>' is not approvable ...` | No está `approved`/`pending_approval` |
| 409 | `change_type mismatch: ...` | `change_type` ≠ `api_toggle` |
| 502 | `<error_msg>` / `Lambda call failed` | API ViPPO devolvió no-2xx o `success≠true` |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer'])**.
2. **Valida** `request_id` en body.
3. **`loadApprovableRequest(request_id, 'api_toggle')`**: SELECT `admin_change_requests`; valida `change_type='api_toggle'` + status approvable. Verifica `entity_type='merchant_license'`.
4. Lee `products` + `reason` del payload. Valida `products` array no vacío.
5. **`POST VIPPO_LICENSE_UPDATE_URL`** (header `x-api-key: VIPPO_API_KEY`) con body:
   ```json
   { "action": "api", "cv_merchant": "<id>", "products": [ { "name": "...", "enabled": true } ] }
   ```
   Si no-2xx o `success≠true` → `markRequestFailed` + audit `license.api_toggle.failed`. Return código upstream (o 502).
6. **`markRequestCompleted(request_id, lambdaData)`** → row a `completed`.
7. **Audit log**:
   ```ts
   {
     action: 'license.api_toggled',
     entity_type: 'license',
     entity_id: cvMerchant,
     new_data: lambdaData.changed ?? null,
     metadata: { request_id, cv_merchant, products, reason }
   }
   ```
8. Return `{ cv_merchant, changed, total }`.

En cualquier excepción tras conocer `request_id`, se hace `markRequestFailed` best-effort antes del 500.

## Source

[`supabase/functions/license-update-api/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-update-api/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-update-api \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id`; la lista `products` sale del row.
- **Secret compartido**: usa el par `VIPPO_LICENSE_UPDATE_URL_QA` / `VIPPO_LICENSE_UPDATE_URL_PROD` con `action='api'` (la misma lambda multi-acción que `license-update-bank` y `license-reset-admin-pwd`, elegida por `envSecret('VIPPO_LICENSE_UPDATE_URL', callerEnv)`). Listado en la tabla de secrets de `CLAUDE.md`.
- Toggles son **merchant-wide** (un permiso por producto, no por caja).
