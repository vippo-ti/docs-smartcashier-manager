---
sidebar_position: 7
title: licenses-sync
---

# `licenses-sync`

Sincroniza el universo de merchants de Trebol hacia la tabla `licenses` de Supabase (la fuente que lee el frontend; Trebol nunca se expone al cliente). Pagina el lambda `VippoDashboardLicenciaListarQA` y hace `upsert` por `cv_merchant` solo de columnas-espejo. Disparada por el botón "Sincronizar" del dashboard.

## Endpoint

```
POST /functions/v1/licenses-sync
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{}    // sin body — no se lee nada del request
```

## Response (200)

```ts
{
  synced: number,         // filas upserteadas en licenses
  total: number           // total reportado por el lambda de Trebol
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 401 | `Missing authorization token` / `Invalid or expired token` | Sin JWT o JWT inválido |
| 403 | `Role '<rol>' is not authorized for this action` / `Account not active. Contact a Maintainer.` | Rol no permitido o cuenta inactiva |
| 500 | `Profile not found` | Perfil del caller inexistente |
| 500 | `Upsert failed: <mensaje>` | Error de Postgres en el upsert |
| 502 | `<error_msg>` / `Lambda /licencia/listar failed` | El lambda de Trebol devolvió no-2xx o `success !== true` |
| 500 | `Internal server error` | Error inesperado |

## Lógica

1. **Auth + requireRole(['operations_manager', 'maintainer'])**.
2. **Lee secrets**: `VIPPO_LICENSES_LIST_URL` (base del lambda) y `VIPPO_API_KEY`.
3. **Paginación** (`PAGE_SIZE = 200`) con loop `do…while`:
   - `GET ${baseUrl}?limit=200&offset=<offset>` con header `x-api-key`.
   - Si `!res.ok` o `data.success !== true` → 502 con `data.error_msg` (fallback `Lambda /licencia/listar failed`).
   - `total = Number(data.total ?? 0)`; acumula `data.licenses` en `merchants`.
   - Avanza `offset += 200`; corta si la página viene vacía o si `offset >= total`.
4. **Filtra** merchants sin `cv_merchant` y **mapea** (`mapRow`) cada uno a una fila-espejo de `licenses`:
   - `cv_merchant`, `merchant_name` (`first_name + last_name`, fallback `cv_merchant`), `identification` (RIF de la sucursal cero, puede ser `null`), `first_name`, `last_name`, `email`, `phone`, `bank: ''`, `status` (mapeado), `updated_at`.
   - **Mapeo de estatus** (`estatus_merchant` de Trebol → `licenses.status`): `Activo→active`, `Suspendido→suspended`, `Bloqueado→blocked`, `Sin activar→pending_activation`, default `pending_activation`.
5. **UPSERT** en `licenses` con `onConflict: 'cv_merchant'`. Si falla → 500 `Upsert failed: ...`.
   - **No toca** `admin_pwd`, credenciales, `created_by`, `request_id` ni `total_boxes`: en INSERT toman su default; en UPDATE se preservan (no van en el objeto upsert).
6. **Audit log**:
   ```ts
   {
     action: 'licenses.synced',
     entity_type: 'license',
     metadata: { synced: rows.length, total }
   }
   ```
7. Return `{ synced, total }`.

## Source

[`supabase/functions/licenses-sync/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/licenses-sync/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/licenses-sync \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Notas

- **Trebol nunca llega al cliente**: el frontend lee `licenses` de Supabase; esta función es el único puente y corre como service-role.
- **El lambda hace `parametros_merchant LEFT JOIN openbanking_users (rol_id=1)`** — `parametros_merchant` no tiene nombre/identificación, el contacto (`first_name`/`last_name`/`email`/`phone`) sale del usuario admin (el LEFT JOIN puede dejar esos campos vacíos).
- **`bank` siempre se escribe `''`** — el lambda no provee banco.
- **Upsert de columnas-espejo únicamente**: no sobreescribe `admin_pwd`/credenciales. El conflicto resuelve por el unique index en `cv_merchant` (migraciones 014/015 hicieron `identification`/`admin_pwd` nullable + unique en `cv_merchant`, y eliminaron el unique de `identification`).
- **Ambigüedad**: el secret apunta al endpoint `GET /licencia-qa/listar` (lambda `VippoDashboardLicenciaListarQA`), pero el mensaje de error en código dice `Lambda /licencia/listar failed`. El path real lo determina la URL completa en `VIPPO_LICENSES_LIST_URL`.
- El audit es best-effort (no falla la request si el insert del log falla).
