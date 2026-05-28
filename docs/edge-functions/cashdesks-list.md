---
sidebar_position: 7
title: cashdesks-list
---

# `cashdesks-list`

Lista las cajas de un merchant. Proxy de solo lectura al Lambda ViPPO `GET /caja/listar`.

## Endpoint

```
POST /functions/v1/cashdesks-list
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`, `commercial_manager`.
- profile.status='active'.

## Request body

```ts
{
  cv_merchant: string
}
```

## Response (200)

```ts
{
  cashdesks: unknown[]   // pasa tal cual data.cashdesks del Lambda (default [])
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | `Missing authorization token` / `Invalid or expired token` / `Profile not found` / `Account not active. Contact a Maintainer.` | Auth |
| 403 | `Role '<role>' is not authorized for this action` | Role no permitido |
| 502 | `data.error_msg` o `Lambda /caja/listar failed` | Lambda no-2xx o `success !== true` |
| 500 | error message | Excepción no controlada |

> Nota: los errores de auth/role se lanzan como excepción y caen al `catch` final, por lo que se devuelven con HTTP **500**, no 401/403.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer', 'commercial_manager']`).
2. Lee `cv_merchant` del body; si falta → 400.
3. **`GET` al Lambda** `VIPPO_CASHDESKS_LIST_URL?cv_merchant=<encoded>` con header `x-api-key: VIPPO_API_KEY`. El `cv_merchant` viaja en query string (`encodeURIComponent`), no en body.
4. Si `!lambdaRes.ok || data.success !== true` → 502 con `data.error_msg` (fallback `Lambda /caja/listar failed`).
5. Return `{ cashdesks: data.cashdesks ?? [] }`.

No lee ni escribe tablas de Supabase. No emite audit log (es solo lectura).

## Source

[`supabase/functions/cashdesks-list/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/cashdesks-list/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/cashdesks-list \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<cv_merchant>"}'
```

## Notas

- Endpoint de **solo lectura**: no toca Postgres ni el workflow de `admin_change_requests`.
- A diferencia de `branches-list` / `cashiers-list`, el Lambda upstream se invoca con **`GET`** y el `cv_merchant` en query string.
- Las mutaciones de cajas van por [`cashdesk-dispatch`](./cashdesk-dispatch.md).
