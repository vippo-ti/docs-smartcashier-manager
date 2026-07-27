---
sidebar_position: 19
title: license-resend-credentials
---

# `license-resend-credentials`

Reenvía el email de activación/credenciales de una licencia ya existente. Útil desde el dashboard cuando el admin del merchant no recibió el email original (después de un alta, un reset de credenciales, etc.).

## Endpoint

```
POST /functions/v1/license-resend-credentials
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `seller`, `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

**Importante**: un `seller` solo puede reenviar credenciales de licencias donde `licenses.assigned_to = caller.id`. Los otros tres roles pueden reenviar para cualquier licencia del environment.

## Request body

```ts
{
  cv_merchant: string   // 5 dígitos
}
```

## Response (200)

```ts
{
  ok: true,
  emailed: boolean      // true si el email se encoló correctamente, false si no había email o falló
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `cv_merchant is required` | Body sin `cv_merchant` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `No estás asignado a esta licencia` | `seller` cuyo `licenses.assigned_to` no coincide con la licencia |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 404 | `Licencia no encontrada` | No hay fila en `licenses` para `cv_merchant` + `environment` |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['seller', 'commercial_manager', 'operations_manager', 'maintainer']`).
2. Lee `cv_merchant` del body; si falta → 400.
3. **SELECT** la fila de `licenses` filtrada por `cv_merchant` + `environment=callerEnv` (email, first_name, last_name, merchant_name, api_smart, admin_pwd, apikey_c2p, apikey_p2c, assigned_to).
4. Si no existe → 404.
5. **Si el caller es `seller`**, valida que `licenses.assigned_to === caller.id`. Si no, → 403.
6. **Envía email** al admin del merchant con `sendLicenseActivatedEmail` (best-effort: si falla, se loguea pero **no** falla la request — el caller recibe `emailed: false` y un 200).
7. **Emite audit log** con `action='license.credentials_resent'`, `entity_type='license'`, `entity_id=cv_merchant`, metadata `{ cv_merchant, api_smart, emailed }`.
8. Return `{ ok: true, emailed }`.

## Source

[`supabase/functions/license-resend-credentials/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-resend-credentials/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/license-resend-credentials \
  -H "Authorization: Bearer <ops-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"cv_merchant":"10015"}'
```

## Notas

- **No modifica la licencia**: ni `admin_pwd`, ni apikeys, ni la fila de `licenses` cambian. Solo dispara el email.
- **Best-effort email**: si el servicio de email falla, la operación sigue considerándose exitosa (`ok: true, emailed: false`) — la auditoría registra el intento.
- **Helper `sendLicenseActivatedEmail`** elige el template según `api_smart` (con o sin `apikey_c2p`/`apikey_p2c` en el cuerpo).
- Reusa el secret `SMARTCASHIER_URL_QA` / `SMARTCASHIER_URL_PROD` (el mismo que `license-register-activate`) como `loginUrl` en el email.
