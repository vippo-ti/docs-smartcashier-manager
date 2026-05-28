---
sidebar_position: 2
title: license-register-activate
---

# `license-register-activate`

Activa una nueva licencia: registra el comercio en ViPPO externo, llama al endpoint de creación para obtener apikeys y escribe la fila en `licenses`.

## Endpoint

```
POST /functions/v1/license-register-activate
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles permitidos: `operations_manager`, `maintainer`.
- Profile.status debe ser `active`.

## Request body

```ts
{
  request_id: string  // UUID de license_requests
}
```

La solicitud debe:
- Existir.
- Tener `request_type = 'creation'`.
- Estar en `status ∈ {'approved', 'pending_approval'}`.

## Response (200)

```ts
{
  license_id: string,
  cv_merchant: string,
  apikey_c2p: string,
  apikey_p2c: string
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 401 | `Missing authorization token` | Header Authorization ausente |
| 401 | `Invalid or expired token` | JWT no válido |
| 401 | `Account not active. Contact a Maintainer.` | profile.status='inactive' |
| 403 | `Role 'X' is not authorized for this action` | Rol no permitido |
| 404 | `License request not found` | `request_id` no existe o type ≠ creation |
| 409 | `Request status 'X' cannot be activated` | Estado no es approved/pending_approval |
| 500 | `Error saving license to database` | DB INSERT falló (raro) |
| 502 | `Error al registrar merchant (/agregar)` | API ViPPO devolvió no-2xx en /agregar |
| 502 | `Error al activar licencia (/crear)` | API ViPPO devolvió error en /crear |

## Lógica interna

1. **Auth**: `verifyCallerAndGetProfile()` + `requireRole(['operations_manager', 'maintainer'])`.
2. **Lee solicitud** desde DB con service role:
   ```sql
   SELECT * FROM license_requests
   WHERE id = $1 AND request_type = 'creation'
   ```
3. **Construye payload merchant** desde la solicitud (no del cliente). Lee `credential_apikey_2` y `credential_name_2` desde las columnas de la fila (migración 017) — para Banesco vienen poblados; para otros bancos quedan vacíos y `credential_2` se serializa como `''`:
   ```ts
   {
     name, identification, first_name, last_name, email, phone,
     bank, bank_account, admin_pwd,
     api_smart, api_change, api_charge, api_validate,
     credential_1: credential_apikey   ? { apikey: credential_apikey }   : '',
     credential_name_1,
     credential_2: credential_apikey_2 ? { apikey: credential_apikey_2 } : '',
     credential_name_2,
   }
   ```
4. **`POST /agregar`** con flat body. Si no-2xx → audit `license.agregar.failed` y return 502.
5. **`POST /crear`** con mismo merchant. Si no-2xx o `rtn !== 0` → audit `license.crear.failed` y return 502.
6. **INSERT licenses** con datos de merchant + respuesta API (`apikey_c2p`, `apikey_p2c`, `cv_merchant`, `result`), `status='active'`, `created_by=caller.id`. Incluye `credential_1` / `credential_name_1` y, cuando aplica, `credential_2` / `credential_name_2` (los dos últimos quedan en `NULL` para bancos distintos de Banesco).
7. **UPDATE license_requests**:
   ```sql
   UPDATE license_requests
   SET status='completed', license_id=$1, approved_by=$2, approved_at=now()
   WHERE id=$3
   ```
8. **Audit log**:
   ```ts
   {
     action: 'license.created',
     entity_type: 'license',
     entity_id: license.id,
     new_data: { cv_merchant, identification },
     metadata: { request_id, api_result: result }
   }
   ```
9. Return `{ license_id, cv_merchant, apikey_c2p, apikey_p2c }`.

## Variables de entorno

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (auto).
- `VIPPO_API_BASE_URL` (e.g. `https://api.vippo.example`).
- `VIPPO_API_KEY` (header `x-api-key`).

## Headers a API ViPPO

```
Content-Type: application/json
x-api-key: <VIPPO_API_KEY>
```

## Source

[`supabase/functions/license-register-activate/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-register-activate/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-register-activate \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid>"}'
```
