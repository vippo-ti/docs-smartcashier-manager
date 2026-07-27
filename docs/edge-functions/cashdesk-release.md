---
sidebar_position: 15
title: cashdesk-release
---

# `cashdesk-release`

Libera la(s) sesión(es) activa(s) de una caja para un `(cv_merchant, usuario_caja)` dado. Es una **acción directa** (no pasa por `admin_change_requests`) accesible incluso a `seller`, pensada para desbloquear a un cajero atascado sin necesitar aprobación de un manager. Llama al mismo Lambda que `cashdesk-dispatch` (`VIPPO_CASHDESK_MUTATION_URL`) con `action='release_session'`.

## Endpoint

```
POST /functions/v1/cashdesk-release
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `seller`, `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  cv_merchant: string,
  id_caja?: string,        // opcional, solo para el audit log
  usuario_caja: string,
  reason: string           // mín. 3 caracteres
}
```

## Response (200)

```ts
// el JSON crudo del Lambda upstream (lambdaData), pasa tal cual
Record<string, unknown>
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 400 | `usuario_caja is required` | Body sin `usuario_caja` |
| 400 | `reason is required (min 3 chars)` | `reason` ausente o < 3 chars |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 403 | `No estás asignado a esta licencia` | `seller` cuyo `licenses.assigned_to` no coincide con el caller |
| 404 | `Licencia no encontrada` | No hay fila en `licenses` para `cv_merchant` + `environment` |
| 502 / 4xx-5xx upstream | `lambdaData.error_msg` / `lambdaData.error` / `Lambda release_session failed` | Lambda no-2xx o `success !== true` |
| 500 | error message | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['seller', 'commercial_manager', 'operations_manager', 'maintainer']`).
2. Valida `cv_merchant`, `usuario_caja` y `reason` (≥ 3 chars, trim).
3. **`assertLicenseReadAccess(caller, cvMerchant, callerEnv)`**: managers pasan siempre; un `seller` solo pasa si `licenses.assigned_to = caller.id` para ese `cv_merchant` + `environment`.
4. **`POST` al Lambda** `envSecret('VIPPO_CASHDESK_MUTATION_URL', callerEnv)` (header `x-api-key`) con body:
   ```json
   { "action": "release_session", "cv_merchant": "<id>", "usuario_caja": "<usuario>" }
   ```
5. **Si falla** (`!ok || success !== true`) → audit `cashdesk.release.failed` (`entity_type: 'cashdesk'`, `entity_id: '<cv_merchant>:<id_caja o usuario_caja>'`, `metadata: { cv_merchant, id_caja, usuario_caja, reason, upstream_status, upstream_body }`). Return con status del Lambda (4xx-5xx) o 502.
6. **Si OK** → audit `cashdesk.release` con `old_data: { usuario_caja }`, `new_data: { token_sesion: '', usuario_caja: null }`, `metadata: { cv_merchant, id_caja, usuario_caja, reason, released_count, released }` (los dos últimos campos vienen del Lambda).
7. Return `lambdaData` (200).

## Source

[`supabase/functions/cashdesk-release/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/cashdesk-release/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/cashdesk-release \
  -H "Authorization: Bearer <seller-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<cv_merchant>","usuario_caja":"<usuario>","reason":"Cajero bloqueado"}'
```

## Notas

- **Sin workflow de aprobación**: a diferencia de `cashdesk-dispatch` (que exige un `admin_change_requests` `approved`/`pending_approval`), esta función ejecuta inmediatamente — el comentario del código dice explícitamente "No approval workflow — mirrors clean-phone-vippo".
- **Único endpoint de mutación de cajas accesible a `seller`** (usa `assertLicenseReadAccess`, no `requireRole(['operations_manager','maintainer'])`), justamente porque libera solo la sesión de una caja que el vendedor ya tiene asignada.
- Comparte secret y Lambda con [`cashdesk-dispatch`](./cashdesk-dispatch.md) (`VIPPO_CASHDESK_MUTATION_URL`), pero un `action` distinto (`release_session`).
