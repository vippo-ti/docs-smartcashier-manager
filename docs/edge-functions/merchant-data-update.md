---
sidebar_position: 20
title: merchant-data-update
---

# `merchant-data-update`

Aplica un cambio parcial de datos básicos del merchant (`merchant_name`, `identification`, `first_name`, `last_name`, `email`, `phone`, `commercial_name`) a través del workflow [`admin_change_requests`](../data-model/admin-change-requests.md). Es la **hermana** de `license-update-bank` / `license-update-api` / `license-reset-admin-pwd`: reusa la **misma Lambda upstream** (`vippo_dashboard_licencia_update`) con `action='merchant_data_update'`.

## Endpoint

```
POST /functions/v1/merchant-data-update
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  request_id: string   // UUID de la fila admin_change_requests
}
```

**El body del cliente solo lleva `request_id`.** El payload editable (`merchant_name`, `identification`, `first_name`, `last_name`, `email`, `phone`, `commercial_name`, `reason`) viaja en la columna `admin_change_requests.payload` y la edge function lo lee de la DB — **trust boundary**.

## Response (200)

```ts
{
  cv_merchant: string,
  no_op: boolean,      // true si la Lambda no hizo cambios upstream
  changed: string[],   // campos efectivamente cambiados
  old_data: object,    // estado anterior (Lambda)
  new_data: object     // estado nuevo (Lambda)
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `request_id is required` | Body sin `request_id` |
| 400 | `entity_type '<x>' is not 'merchant_license'` | `admin_change_requests.entity_type` no es `merchant_license` |
| 400 | `No editable fields present in payload` | El payload jsonb no trae ningún campo de `EDITABLE_FIELDS` |
| 400 | `<error_code>` / `cv_merchant inválido` | Lambda devolvió 4xx (p.ej. validación upstream) |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 404 | `request <id> not found` | No existe la fila (o no es del environment del caller) |
| 500 | `err.message` | Excepción no controlada |
| 502 | `<error_msg>` / `<error_code>` | Lambda upstream devolvió no-2xx (cualquier `trebolEntries` no-Supabase-only) |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['operations_manager', 'maintainer']`).
2. Lee `request_id` del body; si falta → 400.
3. **`loadApprovableRequest<MerchantDataUpdatePayload>(svc, requestId, 'merchant_data_update', callerEnv)`** — helper compartido que valida que la fila exista, sea del environment del caller, y esté en estado approvable (`pending_approval` o `approved`).
4. **Valida** que `entity_type === 'merchant_license'`. Si no → 400.
5. **Filtra** los campos editables del payload contra la whitelist `EDITABLE_FIELDS` (descarta `bank`/`bank_account` a propósito — esos viven en `bank_update`).
6. **Separa en dos grupos**:
   - `trebolEntries` — campos que SÍ van a la Lambda (todos excepto `commercial_name` y `merchant_name`, que son solo-Supabase).
   - `SUPABASE_ONLY_FIELDS` (`commercial_name`, `merchant_name`) — solo se aplican al espejo `licenses`.
7. **Si `trebolEntries` no está vacío**: `POST` a `VIPPO_LICENSE_UPDATE_URL` (mismo secret que `license-update-bank` / `license-update-api`) con `{ action: 'merchant_data_update', cv_merchant, fields, reason }` + header `x-api-key: VIPPO_API_KEY`. Si falla o `lambdaRes.success !== true` → `markRequestFailed` + audit + return error.
8. **Update in-place** del espejo `licenses` con TODOS los campos editables del payload (best-effort; si falla, se loguea pero no rompe el flujo — la Lambda ya auditó upstream).
9. **`markRequestCompleted`** + audit `license.merchant_data_updated` con `old_data`/`new_data`/`changed`/`reason`/`no_op` en metadata.
10. Return `{ cv_merchant, no_op, changed, old_data, new_data }`.

## Whitelist editable (`EDITABLE_FIELDS`)

```ts
const EDITABLE_FIELDS = [
  "merchant_name",
  "identification",
  "first_name",
  "last_name",
  "email",
  "phone",
  "commercial_name",
] as const;
```

Defensa contra privilege creep: si alguien añade un campo sensible al payload jsonb sin actualizar esta lista, **no se propaga** a la Lambda ni al espejo.

## Campos solo-Supabase (`SUPABASE_ONLY_FIELDS`)

- `commercial_name` — migración `031`: nunca se envía a Trebol (es nombre de fantasía local).
- `merchant_name` — sin columna equivalente en Trebol (es un valor derivado `first_name + last_name` recalculado en `licenses-sync`). Se persiste como override manual en el espejo, sabiendo que el próximo sync puede recalcularlo.

Si los **únicos** campos modificados son estos dos, **la Lambda ni siquiera se invoca** — el flujo solo actualiza el espejo Supabase.

## Source

[`supabase/functions/merchant-data-update/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/merchant-data-update/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/merchant-data-update \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"request_id":"<uuid-de-admin_change_request>"}'
```

## Notas

- **Reusa `VIPPO_LICENSE_UPDATE_URL`** (no necesita un secret nuevo): misma Lambda `vippo_dashboard_licencia_update` que `license-update-bank` / `-api` / `license-reset-admin-pwd`. Dispatch por `action`.
- **Hasta que la Lambda y el SP `sp_merchant_data_update` existan en Trebol**, todas las invocaciones que incluyan al menos un campo Trebol fallan con 502 — esperado. Los campos Supabase-only funcionan siempre.
- **Banco/cuenta NO se editan aquí** — exclusivamente vía `bank_update` / `EditBankModal` para evitar dos caminos de aprobación mutando el mismo dato.
- `reason` es obligatorio en el payload (mín 3 chars) y se persiste en `audit_log` para trazabilidad.
