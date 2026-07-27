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
- Header `x-environment: qa|prod` requerido (`readEnvironment(req)`); determina qué par de secrets `_QA`/`_PROD` se usa y se valida contra `license_requests.environment`.

## Request body

```ts
{
  request_id: string,        // UUID de license_requests
  assigned_to?: string       // opcional, solo aplica si la solicitud la levantó un manager
}
```

La solicitud debe:
- Existir.
- Tener `request_type = 'creation'`.
- Tener `environment` igual al `callerEnv` del header `x-environment` (si no, 409).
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
| 409 | `Request environment 'X' does not match caller 'Y'` | `license_requests.environment` ≠ `callerEnv` del header `x-environment` |
| 409 | `Request status 'X' cannot be activated` | Estado no es approved/pending_approval |
| 500 | `Error saving license to database` | DB INSERT falló (raro) |
| 502 | `Error al registrar merchant (/agregar)` | API ViPPO devolvió no-2xx en /agregar |
| 502 | `Error al activar licencia (/crear)` | API ViPPO devolvió error en /crear |

## Lógica interna

1. **`callerEnv = readEnvironment(req)`**, luego **Auth**: `verifyCallerAndGetProfile()` + `requireRole(['operations_manager', 'maintainer'])`.
2. **Lee solicitud** desde DB con service role:
   ```sql
   SELECT * FROM license_requests
   WHERE id = $1 AND request_type = 'creation'
   ```
   Valida `licReq.environment === callerEnv` (si no, 409).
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
4. **`POST /agregar`** (URL = `envSecret('VIPPO_LICENSE_AGREGAR_URL', callerEnv)`) con flat body. Si no-2xx → audit `license.agregar.failed` y return 502. Si la respuesta trae `object.cv_merchant` y la solicitud no lo tenía, se guarda en `license_requests.cv_merchant` (para poder reintentar `/crear` sin duplicar el alta si ese segundo paso falla).
5. **`POST /crear`** (URL = `envSecret('VIPPO_LICENSE_CREATE_URL', callerEnv)`) con mismo merchant. Si no-2xx o `rtn !== 0` → audit `license.crear.failed` y return 502.
6. **Resuelve `assigned_to`**: si quien levantó la solicitud es un `seller` activo, la licencia se le asigna automáticamente (ignora cualquier `assigned_to` del body); si no, se honra `assigned_to` del body solo si apunta a un `seller` activo.
7. **INSERT licenses** con datos de merchant + respuesta API (`apikey_c2p`, `apikey_p2c`, `cv_merchant`, `result`), `status='active'`, `assigned_to`, `environment: callerEnv`, `created_by=caller.id`. Incluye `credential_1` / `credential_name_1` y, cuando aplica, `credential_2` / `credential_name_2` (los dos últimos quedan en `NULL` para bancos distintos de Banesco).
8. **UPDATE license_requests**:
   ```sql
   UPDATE license_requests
   SET status='completed', license_id=$1, approved_by=$2, approved_at=now()
   WHERE id=$3
   ```
9. **Audit log**:
   ```ts
   {
     action: 'license.created',
     entity_type: 'license',
     entity_id: license.id,
     new_data: { cv_merchant, identification, assigned_to },
     metadata: { request_id, api_result: result, assigned_to },
     environment: callerEnv
   }
   ```
10. **Email al admin del merchant** (fire-and-forget, no bloquea la respuesta): `sendLicenseActivatedEmail(...)` con `loginUrl: envSecret('SMARTCASHIER_URL', callerEnv)`. Si falla, solo se loguea a stderr.
11. Return `{ license_id, cv_merchant, apikey_c2p, apikey_p2c }`.

## Variables de entorno

- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (auto).
- Cada URL upstream es un **par** de secrets `_QA`/`_PROD`, elegido en runtime por `envSecret(baseName, callerEnv)` según el header `x-environment`:
  - `VIPPO_LICENSE_AGREGAR_URL_QA` / `VIPPO_LICENSE_AGREGAR_URL_PROD` — paso `/agregar`.
  - `VIPPO_LICENSE_CREATE_URL_QA` / `VIPPO_LICENSE_CREATE_URL_PROD` — paso `/crear`.
  - `SMARTCASHIER_URL_QA` / `SMARTCASHIER_URL_PROD` — URL de login embebida en el email de credenciales.
- `VIPPO_API_KEY` (single, compartido, header `x-api-key`).

No existe `VIPPO_API_BASE_URL` como secret único — cada endpoint upstream tiene su propio par de variables `_QA`/`_PROD` (ver sección "Edge function secrets" del `CLAUDE.md` del repo).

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
