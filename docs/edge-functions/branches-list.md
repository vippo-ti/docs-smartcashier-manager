---
sidebar_position: 6
title: branches-list
---

# `branches-list`

Lista las sucursales de un merchant. Proxy de solo lectura al Lambda ViPPO `POST /sucursal/listar`.

## Endpoint

```
POST /functions/v1/branches-list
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
  branches: unknown[]   // pasa tal cual data.branches del Lambda (default [])
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | `Missing authorization token` / `Invalid or expired token` / `Profile not found` / `Account not active. Contact a Maintainer.` | Auth |
| 403 | `Role '<role>' is not authorized for this action` | Role no permitido |
| 502 | `data.error_msg` o `Lambda /sucursal/listar failed` | Lambda no-2xx o `success !== true` |
| 500 | error message | Excepción no controlada |

> Nota: los errores de auth/role se lanzan como excepción y caen al `catch` final, por lo que se devuelven con HTTP **500**, no 401/403.

## Lógica

1. **Auth + requireRole** (`['operations_manager', 'maintainer', 'commercial_manager']`).
2. Lee `cv_merchant` del body; si falta → 400.
3. **`POST` al Lambda** `VIPPO_BRANCHES_LIST_URL` con header `x-api-key: VIPPO_API_KEY` y body:
   ```json
   { "cv_merchant": "<cv_merchant>" }
   ```
4. Si `!lambdaRes.ok || data.success !== true` → 502 con `data.error_msg` (fallback `Lambda /sucursal/listar failed`).
5. Return `{ branches: data.branches ?? [] }`.

No lee ni escribe tablas de Supabase. No emite audit log (es solo lectura).

## Source

[`supabase/functions/branches-list/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/branches-list/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/branches-list \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<cv_merchant>"}'
```

## Notas

- Endpoint de **solo lectura**: no toca Postgres ni el workflow de `admin_change_requests`.
- Las mutaciones de sucursales van por [`branch-dispatch`](./branch-dispatch.md).
- La forma exacta de cada elemento de `branches` la define el Lambda upstream; esta función la pasa sin transformar.
