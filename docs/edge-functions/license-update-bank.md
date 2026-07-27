---
sidebar_position: 8
title: license-update-bank
---

# `license-update-bank`

Update real del banco del merchant (`bancos_openbanking_clientes` en Trebol) vía el workflow `admin_change_requests`. Llama al API ViPPO (`VIPPO_LICENSE_UPDATE_URL`, `action='bank'`) y registra audit log.

## Endpoint

```
POST /functions/v1/license-update-bank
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

El payload se lee del row de `admin_change_requests` (`change_type='bank_update'`). Forma:

```ts
{
  cod_banco: string,
  numero_cuenta?: string,
  reason: string
}
```

## Response (200)

```ts
{
  cv_merchant: string,
  old_data: object,   // banco previo según la lambda
  new_data: object    // banco nuevo según la lambda
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'merchant_license'` | Request apunta a otra entidad |
| 400 | `cod_banco is required` | Payload sin `cod_banco` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 404 | `Admin change request not found` | `request_id` inexistente |
| 409 | `Request already completed (idempotent reject)` | Row ya `completed` |
| 409 | `Request is in terminal state '<x>'` | Row `rejected`/`failed` |
| 409 | `Request status '<x>' is not approvable ...` | No está `approved`/`pending_approval` |
| 409 | `change_type mismatch: ...` | `change_type` ≠ `bank_update` |
| 502 | `<error_msg>` / `Lambda call failed` | API ViPPO devolvió no-2xx o `success≠true` |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer'])**.
2. **Valida** `request_id` en body.
3. **`loadApprovableRequest(request_id, 'bank_update')`**: SELECT `admin_change_requests`; valida `change_type='bank_update'` + status approvable. Verifica `entity_type='merchant_license'`.
4. Lee `cod_banco`, `numero_cuenta?` y `reason` del payload. Valida `cod_banco` presente.
5. **`POST VIPPO_LICENSE_UPDATE_URL`** (header `x-api-key: VIPPO_API_KEY`) con body:
   ```json
   { "action": "bank", "cv_merchant": "<id>", "cod_banco": "<x>", "numero_cuenta": "" }
   ```
   Si no-2xx o `success≠true` → `markRequestFailed` + audit `license.bank_update.failed`. Return código upstream (o 502).
6. **`markRequestCompleted(request_id, lambdaData)`** → row a `completed`.
7. **Audit log**:
   ```ts
   {
     action: 'license.bank_updated',
     entity_type: 'license',
     entity_id: cvMerchant,
     old_data: lambdaData.old_data ?? null,
     new_data: lambdaData.new_data ?? null,
     metadata: { request_id, cv_merchant, reason }
   }
   ```
8. Return `{ cv_merchant, old_data, new_data }`.

En cualquier excepción tras conocer `request_id`, se hace `markRequestFailed` best-effort antes del 500.

## Source

[`supabase/functions/license-update-bank/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-update-bank/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-update-bank \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id`; `cod_banco`/`numero_cuenta` salen del row.
- **Secret compartido**: usa el par `VIPPO_LICENSE_UPDATE_URL_QA` / `VIPPO_LICENSE_UPDATE_URL_PROD` con `action='bank'` (la misma lambda multi-acción que `license-update-api` y `license-reset-admin-pwd`, elegida por `envSecret('VIPPO_LICENSE_UPDATE_URL', callerEnv)`). Listado en la tabla de secrets de `CLAUDE.md`.
- **No escribe el espejo `licenses`** localmente; `old_data`/`new_data` vienen de la lambda y solo se persisten en `audit_log`.
