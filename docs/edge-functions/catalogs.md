---
sidebar_position: 6
title: catalogs
---

# `catalogs`

Proxy auth+role-gated al Lambda upstream `/catalogos`. Devuelve todos los catálogos FK referenciados por `parametros_merchant` + `parametros_cajamerchant` + `openbanking_users`. Cachea la respuesta en memoria por 5 minutos.

## Endpoint

```
POST /functions/v1/catalogs
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`, `commercial_manager`.
- profile.status='active'.

## Request body

No lee body. La función ignora cualquier payload — es un `GET` semántico disfrazado de `POST` (la convención de invocación del proyecto es `POST`).

```ts
{} // sin campos
```

## Response (200)

```ts
{
  catalogs: unknown,   // objeto `catalogos` que devolvió el Lambda upstream
  cached: boolean      // true si vino del cache en memoria (TTL 5 min)
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 401 | `Missing authorization token` | Sin header `Authorization` |
| 401 | `Invalid or expired token` | JWT inválido |
| 401 | `Profile not found` | Usuario sin fila en `profiles` |
| 401 | `Account not active. Contact a Maintainer.` | profile.status ≠ 'active' |
| 403 | `Role '<role>' is not authorized for this action` | Rol fuera de la lista permitida |
| 502 | `<error_msg upstream>` o `Upstream catalogs failed: <status>` | Lambda devolvió no-2xx o `success !== true` |
| 500 | `<error.message>` o `Internal server error` | Excepción no controlada |

## Lógica

1. **Auth + role check**: `verifyCallerAndGetProfile` + `requireRole(['operations_manager', 'maintainer', 'commercial_manager'])`.
2. **Cache hit**: si existe `cache` con antigüedad < `CACHE_TTL_MS` (5 min), retorna `{ catalogs: cache.body, cached: true }` sin llamar al upstream.
3. **`GET` al Lambda upstream** (`VIPPO_CATALOGS_URL`) con header `x-api-key: VIPPO_API_KEY`.
4. Si `!lambdaRes.ok` **o** `data.success !== true` → retorna 502 con `data.error_msg` (o `Upstream catalogs failed: <status>` como fallback).
5. **Guarda en cache** `data.catalogos ?? {}` con `at = now` y retorna `{ catalogs: cache.body, cached: false }`.

## Source

[`supabase/functions/catalogs/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/catalogs/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/catalogs \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Notas

- **No emite audit log** — es una lectura read-only sin efectos secundarios.
- **Cache es por instancia (en memoria del Worker)**, no compartido. Distintas instancias del edge function pueden devolver `cached: false` aunque otra ya tenga datos frescos; el TTL es por instancia.
- El path upstream sigue siendo `/catalogos` (no se controla su naming); la respuesta hacia el frontend usa la key `catalogs` (convención inglés).
- El upstream debe responder `{ success: true, catalogos: {...} }`. Un `200` con `success !== true` se trata como error 502.
