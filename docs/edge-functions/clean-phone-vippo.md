---
sidebar_position: 17
title: clean-phone-vippo
---

# `clean-phone-vippo`

Limpia/normaliza un número de teléfono contra Trebol. Proxy al Lambda `VIPPO_CLEAN_PHONE_URL` que recibe un teléfono "crudo" y devuelve la versión canónica (formato, código de país, etc.) que Trebol espera. Es la contraparte de escritura de [`check-phone-vippo`](./check-phone-vippo.md) (que es read-only).

## Endpoint

```
POST /functions/v1/clean-phone-vippo
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `seller`, `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  phone: string   // teléfono crudo a normalizar
}
```

## Response (200)

```ts
// JSON crudo del Lambda upstream (shape lo define Trebol)
Record<string, unknown>
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `phone is required` | Body sin `phone` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 502 | `data.error_code` o `Error cleaning phone in Trebol` | Lambda devolvió no-2xx |
| 500 | `err.message` o `Internal error` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['seller', 'commercial_manager', 'operations_manager', 'maintainer']`).
2. Lee `phone` del body; si falta → 400.
3. **`POST` al Lambda** `envSecret('VIPPO_CLEAN_PHONE_URL', callerEnv)` con header `x-api-key: envSecret('VIPPO_API_KEY', callerEnv)` y body `{ phone }`.
4. Si `!res.ok` → 502 con `data.error_code` (fallback `Error cleaning phone in Trebol`).
5. **Emite audit log** con `action='phone.cleaned'`, `entity_type='vippo_account'`, `entity_id=phone` y metadata `{ phone, success: true }`.
6. Return el JSON del Lambda tal cual.

## Source

[`supabase/functions/clean-phone-vippo/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/clean-phone-vippo/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/clean-phone-vippo \
  -H "Authorization: Bearer <seller-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"phone":"04121234567"}'
```

## Notas

- **Diferencia clave con `check-phone-vippo`**: este sí **emite audit log** (`action='phone.cleaned'`) — es una operación de normalización que puede tener efectos downstream en Trebol, no una simple lectura.
- Se usa típicamente después de `check-phone-vippo` (que confirma que el teléfono existe) para obtener la versión canónica que Trebol acepta al momento de alta/modificación.
- El Lambda upstream (`VIPPO_CLEAN_PHONE_URL`) es el par `_QA`/`_PROD` documentado en la tabla de secrets de `CLAUDE.md` (header `x-api-key: VIPPO_API_KEY` compartido, sin par por función).
