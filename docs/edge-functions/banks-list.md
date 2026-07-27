---
sidebar_position: 13
title: banks-list
---

# `banks-list`

Lista los bancos afiliados de un merchant (N bancos por merchant, a diferencia del banco único legado de `license-extras`). Proxy de solo lectura al Lambda ViPPO `/bancos/listar`. Respeta el trust boundary de lectura: un `seller` solo puede consultar merchants que tenga asignados.

## Endpoint

```
POST /functions/v1/banks-list
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `seller`, `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  cv_merchant: string
}
```

## Response (200)

```ts
{
  banks: unknown[]   // pasa tal cual data.banks del Lambda (default [])
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 403 | `No estás asignado a esta licencia` | `seller` cuyo `licenses.assigned_to` no coincide con el caller |
| 404 | `Licencia no encontrada` | No hay fila en `licenses` para `cv_merchant` + `environment` |
| 500 | mensaje de `assertLicenseReadAccess` | Error de Postgres al validar acceso |
| 502 | `data.error_msg` o `Lambda /bancos/listar failed` | Lambda no-2xx o `success !== true` |
| 500 | error message | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['seller', 'commercial_manager', 'operations_manager', 'maintainer']`).
2. Lee `cv_merchant` del body; si falta → 400.
3. **`assertLicenseReadAccess(caller, cvMerchant, callerEnv)`** (`_shared/license-access.ts`): managers (`commercial_manager`/`operations_manager`/`maintainer`) pasan siempre; un `seller` solo pasa si existe una fila `licenses` con `cv_merchant` + `environment=callerEnv` y `assigned_to = caller.id`.
4. **`POST` al Lambda** `envSecret('VIPPO_BANKS_LIST_URL', callerEnv)` con header `x-api-key: envSecret('VIPPO_API_KEY', callerEnv)` y body `{ cv_merchant }`.
5. Si `!lambdaRes.ok || data.success !== true` → 502 con `data.error_msg` (fallback `Lambda /bancos/listar failed`).
6. Return `{ banks: data.banks ?? [] }`.

No escribe tablas ni emite audit log (es solo lectura).

## Source

[`supabase/functions/banks-list/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/banks-list/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/banks-list \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<cv_merchant>"}'
```

## Notas

- **Distinto de `license-extras`**: `license-extras` expone el banco único legado de la licencia; `banks-list` expone el universo N:1 de bancos afiliados por merchant (multi-banco vía `bank-dispatch`).
- **Único de este grupo de listados que gatea a `seller`** — usa `assertLicenseReadAccess`, el mismo helper que `cashdesk-release`, en vez del patrón `requireRole(['operations_manager','maintainer','commercial_manager'])` de `branches-list`/`cashdesks-list`/`cashiers-list`.
- Las mutaciones de bancos van por [`bank-dispatch`](./bank-dispatch.md).
