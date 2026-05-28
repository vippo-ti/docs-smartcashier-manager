---
sidebar_position: 8
title: cashiers-list
---

# `cashiers-list`

Lista los cajeros de un merchant. Proxy de solo lectura al Lambda ViPPO `POST /cajero/listar`.

## Endpoint

```
POST /functions/v1/cashiers-list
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
  cashiers: unknown[]   // pasa tal cual data.cashiers del Lambda (default [])
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | `Missing authorization token` / `Invalid or expired token` / `Profile not found` / `Account not active. Contact a Maintainer.` | Auth |
| 403 | `Role '<role>' is not authorized for this action` | Role no permitido |
| 502 | `data.error_msg` o `Lambda /cajero/listar failed` | Lambda no-2xx o `success !== true` |
| 500 | error message | Excepción no controlada |

> Nota: los errores de auth/role se lanzan como excepción y caen al `catch` final, por lo que se devuelven con HTTP **500**, no 401/403.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer', 'commercial_manager']`).
2. Lee `cv_merchant` del body; si falta → 400.
3. **`POST` al Lambda** `VIPPO_CASHIERS_LIST_URL` con header `x-api-key: VIPPO_API_KEY` y body:
   ```json
   { "cv_merchant": "<cv_merchant>" }
   ```
4. Si `!lambdaRes.ok || data.success !== true` → 502 con `data.error_msg` (fallback `Lambda /cajero/listar failed`).
5. Return `{ cashiers: data.cashiers ?? [] }`.

No lee ni escribe tablas de Supabase. No emite audit log (es solo lectura).

## Source

[`supabase/functions/cashiers-list/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/cashiers-list/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/cashiers-list \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<cv_merchant>"}'
```

## Notas

- Endpoint de **solo lectura**: no toca Postgres ni el workflow de `admin_change_requests`.
- La respuesta del Lambda se devuelve sin sanitizar; las mutaciones de cajeros (que sí manejan `password`) van por [`cashier-dispatch`](./cashier-dispatch.md).
