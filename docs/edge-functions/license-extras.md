---
sidebar_position: 11
title: license-extras
---

# `license-extras`

Lectura del estado real (Trebol) de banco + productos/APIs de un merchant. Es un proxy **read-only**: llama al API ViPPO (`VIPPO_LICENSE_EXTRAS_URL`) y devuelve `{ bank, products }`. No escribe en DB ni emite audit log.

## Endpoint

```
POST /functions/v1/license-extras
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
  bank: object,       // estado del banco según Trebol (data.bank ?? {})
  products: unknown[] // productos/APIs según Trebol (data.products ?? [])
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 4xx/502 | `<error_msg>` / `<error_code>` / `Lambda /licencia/extras failed` | API ViPPO devolvió no-2xx o `success≠true` (propaga el código upstream si está en 400–599; si no, 502) |
| 500 | Internal server error | Excepción no controlada |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer','commercial_manager'])**.
2. **Valida** `cv_merchant` en body.
3. **`GET VIPPO_LICENSE_EXTRAS_URL?cv_merchant=<id>`** (header `x-api-key: VIPPO_API_KEY`), `cv_merchant` URL-encoded.
4. Si no-2xx o `data.success !== true` → return error con el código upstream (400–599) o 502. Mensaje: `data.error_msg ?? data.error_code ?? 'Lambda /licencia/extras failed'`.
5. Return `{ bank: data.bank ?? {}, products: data.products ?? [] }`.

**No hay** lecturas/escrituras a Postgres, ni uso de `admin_change_requests`, ni audit log.

## Source

[`supabase/functions/license-extras/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-extras/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-extras \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<id>"}'
```

## Notas

- **Read-only**: no audita (a diferencia de las mutaciones). Provee el estado actual de banco/APIs para precargar formularios antes de un `license-update-bank` / `license-update-api`.
- **Único de este grupo que permite `commercial_manager`** (las mutaciones quedan solo en `operations_manager`/`maintainer`).
- **Secret propio**: par `VIPPO_LICENSE_EXTRAS_URL_QA` / `VIPPO_LICENSE_EXTRAS_URL_PROD` (GET con query param, elegido por `envSecret('VIPPO_LICENSE_EXTRAS_URL', callerEnv)` según el header `x-environment`). Listado en la tabla de secrets de `CLAUDE.md`.
- No expone Trebol al cliente directamente: el cliente solo ve `{ bank, products }` saneado.
