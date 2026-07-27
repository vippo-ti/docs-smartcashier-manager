---
sidebar_position: 12
title: sellers-list
---

# `sellers-list`

Lista los `seller` activos. Lo usan los managers para los modales de activación de licencia y de reasignación de vendedor. Lee `profiles` con service role para no tener que relajar el RLS de `profiles` (restringido a own-row para no-maintainers).

## Endpoint

```
POST /functions/v1/sellers-list
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{} // sin body — no se lee nada del request
```

## Response (200)

```ts
{
  sellers: Array<{
    id: string,
    full_name: string,
    email: string
  }>
}
```

Ordenado por `full_name` ascendente.

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 401 | `Missing authorization token` / `Invalid or expired token` / `Profile not found` / `Account not active. Contact a Maintainer.` | Auth |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 500 | `<error.message>` | Error de Postgres en el SELECT, o excepción no controlada |

## Lógica

1. **Auth + requireRole** (`['commercial_manager', 'operations_manager', 'maintainer']`).
2. **SELECT** `profiles` (service role): `id, full_name, email` `WHERE role='seller' AND status='active'`, `ORDER BY full_name ASC`.
3. Return `{ sellers: data ?? [] }`.

No lee el header `x-environment` ni filtra por `environment` — `profiles` no participa del split QA/Prod (los usuarios son compartidos entre ambos entornos). No emite audit log (solo lectura).

## Source

[`supabase/functions/sellers-list/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/sellers-list/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/sellers-list \
  -H "Authorization: Bearer <manager-jwt>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Notas

- **Endpoint de solo lectura**: no toca `admin_change_requests` ni escribe ninguna tabla.
- Es el único proxy de este grupo que **no llama a la API ViPPO/Trebol** — lee directo de `profiles` en Supabase.
