---
sidebar_position: 3
title: license-suspend
---

# `license-suspend`

Suspende una licencia activa. Llama al API ViPPO `POST /suspender` y actualiza `licenses.status='suspended'`.

## Endpoint

```
POST /functions/v1/license-suspend
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  license_id: string,
  reason?: string
}
```

## Response (200)

```ts
{
  license_id: string,
  status: 'suspended'
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `license_id is required` | Body sin `license_id` |
| 401 | Auth errors | Igual patrón |
| 403 | Role no autorizado | |
| 404 | `License not found` | UUID inválido |
| 409 | `License is already suspended` | Ya estaba `suspended` |
| 502 | `Error al suspender en API externa` | API ViPPO devolvió no-2xx |

## Lógica

1. **Auth + role check**.
2. **SELECT** `licenses` por `id` (`id, identification, status, merchant_name`).
3. Verifica `status !== 'suspended'`.
4. **`POST /suspender`** a API ViPPO con flat body:
   ```json
   { "identification": "<RIF/cédula>" }
   ```
   Si no-2xx → audit `license.suspend.failed` con `metadata.status` y `metadata.body` y `metadata.reason`. Return 502.
5. **UPDATE** licenses:
   ```sql
   UPDATE licenses
   SET status='suspended', updated_by=$1, updated_at=now()
   WHERE id=$2
   ```
6. **Audit log**:
   ```ts
   {
     action: 'license.suspended',
     entity_type: 'license',
     entity_id: license_id,
     old_data: { status: 'active' },
     new_data: { status: 'suspended' },
     metadata: { reason, api_response: suspData }
   }
   ```
7. Return `{ license_id, status: 'suspended' }`.

## Source

[`supabase/functions/license-suspend/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-suspend/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-suspend \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"license_id":"<uuid>","reason":"Cliente cerró operaciones"}'
```

## Notas

- **No valida** que la licencia tenga `cv_merchant` antes de suspender (suspende por `identification`).
- **No reactiva** automáticamente — para revertir, Maintainer hace UPDATE manual.
