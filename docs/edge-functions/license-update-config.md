---
sidebar_position: 7
title: license-update-config
---

# `license-update-config`

Update parcial de la configuración de un merchant (`parametros_merchant` en Trebol) vía el workflow `admin_change_requests`. Solo envía a la lambda los campos editables presentes en el payload. Llama al API ViPPO (`VIPPO_LICENSE_CONFIG_URL`) y registra audit log; **no** escribe directamente columnas en el espejo `licenses`.

## Endpoint

```
POST /functions/v1/license-update-config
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

El payload editable se lee del row de `admin_change_requests` (`change_type='config_update'`). Forma del payload:

```ts
{
  version_merchant?: string,
  id_tipo_merchant?: string,
  id_procesador?: string,
  id_tasa?: string,
  comision?: number,
  maximo_transacciones?: number,
  codigo_merchant?: string,
  tasa_bcv?: number,
  reason: string
}
```

## Response (200)

```ts
{
  cv_merchant: string,
  no_op: boolean,        // true si la lambda no cambió nada
  changed: string[],     // campos cambiados según la lambda
  old_data: object,      // estado previo según la lambda
  new_data: object       // estado nuevo según la lambda
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'merchant_license'` | Request apunta a otra entidad |
| 400 | `No editable fields present in payload` | Todos los campos editables vacíos/`null`/`undefined` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 404 | `Admin change request not found` | `request_id` inexistente |
| 409 | `Request already completed (idempotent reject)` | Row ya `completed` |
| 409 | `Request is in terminal state '<x>'` | Row `rejected`/`failed` |
| 409 | `Request status '<x>' is not approvable ...` | No está `approved`/`pending_approval` |
| 409 | `change_type mismatch: ...` | `change_type` ≠ `config_update` |
| 502 | `<error_msg>` / `Lambda call failed` | API ViPPO devolvió no-2xx o `success≠true` |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer'])**.
2. **Valida** `request_id` en body.
3. **`loadApprovableRequest(request_id, 'config_update')`**: SELECT `admin_change_requests`; valida `change_type='config_update'` + status approvable. Verifica `entity_type='merchant_license'`.
4. Separa `reason` del resto del payload y **filtra** los campos editables (descarta `undefined`/`null`/`''`). Si no queda ninguno → 400.
5. **`POST VIPPO_LICENSE_CONFIG_URL`** (header `x-api-key: VIPPO_API_KEY`) con body:
   ```json
   { "cv_merchant": "<id>", "reason": "...", "<campo>": "<valor>", ... }
   ```
   Si no-2xx o `success≠true` → `markRequestFailed` + audit `license.config_update.failed` (con `metadata.payload` y `metadata.upstream_body`). Return código upstream (o 502).
6. **`markRequestCompleted(request_id, lambdaData)`** → row a `completed`.
7. **Audit log**:
   ```ts
   {
     action: 'license.config_updated',
     entity_type: 'license',
     entity_id: cvMerchant,
     old_data: lambdaData.old_data ?? null,
     new_data: lambdaData.new_data ?? null,
     metadata: { request_id, cv_merchant, changed, reason, no_op }
   }
   ```
8. Return `{ cv_merchant, no_op, changed, old_data, new_data }`.

En cualquier excepción tras conocer `request_id`, se hace `markRequestFailed` best-effort antes del 500.

## Source

[`supabase/functions/license-update-config/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-update-config/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-update-config \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_requests>"}'
```

## Notas

- **Trust boundary**: solo se confía `request_id`; los campos a actualizar salen del row.
- **No escribe el espejo `licenses`** localmente: `old_data`/`new_data` provienen de la lambda y solo se persisten en `audit_log`. El espejo se refresca aparte vía `licenses-sync`.
- `entity_id` del row es el `cv_merchant`.
