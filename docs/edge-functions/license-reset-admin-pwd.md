---
sidebar_position: 10
title: license-reset-admin-pwd
---

# `license-reset-admin-pwd`

Resetea o regenera el password del usuario admin de un merchant. Es una **acción directa** (no usa `admin_change_requests`): el secreto nunca se persiste en el workflow. Llama al API ViPPO (`VIPPO_LICENSE_UPDATE_URL`, `action='admin_pwd'`), que cifra (3DES) y persiste en Trebol; al éxito envía el password en claro por email (SES) al admin del merchant.

## Endpoint

```
POST /functions/v1/license-reset-admin-pwd
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `operations_manager`, `maintainer`.
- profile.status='active'.

## Request body

```ts
{
  cv_merchant: string,
  password?: string,   // si vacío/ausente → se genera uno fuerte de 16 chars
  reason: string       // mín. 3 caracteres
}
```

## Response (200)

```ts
{
  ok: true,
  regenerated: boolean,  // true si el password fue autogenerado
  emailed: boolean       // true si se envió email con el password
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 400 | `reason (min 3 chars) is required` | `reason` ausente o < 3 chars |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<x>' is not authorized for this action` | Rol no permitido |
| 502 | `<error_msg>` / `<error_code>` / `Lambda call failed` | API ViPPO devolvió no-2xx o `success≠true` |

## Lógica

1. **Auth + requireRole(['operations_manager','maintainer'])**.
2. **Valida** `cv_merchant` y `reason` (≥ 3 chars).
3. Determina `regenerated = !provided` y `newPassword = provided || generatePassword(16)` (CSPRNG `crypto.getRandomValues` sobre un alfabeto sin caracteres ambiguos).
4. **`POST VIPPO_LICENSE_UPDATE_URL`** (header `x-api-key: VIPPO_API_KEY`) con body:
   ```json
   { "action": "admin_pwd", "cv_merchant": "<id>", "password_plain": "<secreto>" }
   ```
   La lambda cifra (3DES) y persiste. Si no-2xx o `success≠true` → audit `license.admin_pwd_reset.failed` (con `upstream_status` y `error_code`, **sin el password**). Return código upstream (o 502).
5. **Email best-effort** (no falla la request): SELECT `licenses` por `cv_merchant` (`email, first_name, last_name`) con `.maybeSingle()`; si hay email, `sendAdminPasswordEmail({ to, fullName, newPassword, cvMerchant })`. Errores se loguean a stderr.
6. **Audit log** (sin el password):
   ```ts
   {
     action: 'license.admin_pwd_reset',
     entity_type: 'license',
     entity_id: cvMerchant,
     metadata: { cv_merchant, reason, regenerated, emailed }
   }
   ```
7. Return `{ ok: true, regenerated, emailed }`.

## Source

[`supabase/functions/license-reset-admin-pwd/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-reset-admin-pwd/index.ts)

## Test manual

```bash
# Regenerar (sin enviar password) — se autogenera uno fuerte:
curl -X POST https://<ref>.supabase.co/functions/v1/license-reset-admin-pwd \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"<id>","reason":"Solicitud del cliente"}'
```

## Notas

- **Acción directa**: a diferencia de `license-set-status`/`-update-config`/`-update-bank`/`-update-api`, **no** lee de `admin_change_requests`. El password nunca toca esa tabla ni `external_response`.
- **`admin_pwd` es sensible**: nunca se loguea, audita ni se devuelve en la respuesta. Solo se transmite a la lambda (`password_plain`) y por email al admin.
- **Secret compartido**: usa el par `VIPPO_LICENSE_UPDATE_URL_QA` / `VIPPO_LICENSE_UPDATE_URL_PROD` con `action='admin_pwd'` (misma lambda multi-acción que `license-update-bank`/`-update-api`, elegida por `envSecret('VIPPO_LICENSE_UPDATE_URL', callerEnv)`). Listado en la tabla de secrets de `CLAUDE.md`.
- **Email best-effort**: si no hay `email` en el espejo `licenses` o el provider falla, `emailed=false` pero el reset igual queda aplicado. En ese caso el password autogenerado **no se recupera** (no se persiste en claro en ningún lado de este app).
- **`licenses.admin_pwd` no se escribe aquí**: el cifrado vive en Trebol; el espejo no se actualiza con la credencial.
