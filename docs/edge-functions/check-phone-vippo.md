---
sidebar_position: 16
title: check-phone-vippo
---

# `check-phone-vippo`

Verifica en Trebol si un número de teléfono ya está asociado a una cuenta ViPPO. Proxy de solo lectura, sin trust-boundary de merchant (no valida `cv_merchant`, solo el teléfono en sí).

## Endpoint

```
POST /functions/v1/check-phone-vippo
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: `seller`, `commercial_manager`, `operations_manager`, `maintainer`.
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body

```ts
{
  phone: string
}
```

## Response (200)

```ts
// el JSON crudo del Lambda upstream, pasa tal cual (shape lo define Trebol)
Record<string, unknown>
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `phone is required` | Body sin `phone` |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 502 | `data.error_code` o `Error verifying phone in Trebol` | Lambda devolvió no-2xx |
| 500 | `err.message` o `Internal error` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`**, luego **Auth + requireRole** (`['seller', 'commercial_manager', 'operations_manager', 'maintainer']`).
2. Lee `phone` del body; si falta → 400.
3. **`POST` al Lambda** `envSecret('VIPPO_CHECK_PHONE_URL', callerEnv)` con header `x-api-key: envSecret('VIPPO_API_KEY', callerEnv)` y body `{ phone }`.
4. Si `!res.ok` → 502 con `data.error_code` (fallback `Error verifying phone in Trebol`).
5. Return el JSON del Lambda tal cual, sin transformar.

No escribe tablas de Supabase ni emite audit log — a diferencia de su contraparte de escritura, [`clean-phone-vippo`](./clean-phone-vippo).

## Source

[`supabase/functions/check-phone-vippo/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/check-phone-vippo/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/check-phone-vippo \
  -H "Authorization: Bearer <seller-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"phone":"04121234567"}'
```

## Notas

- **No valida `data.success`** como el resto de los proxies read-only (`branches-list`, `cashiers-list`, etc.) — solo chequea `res.ok`. Si el Lambda responde `200` con un cuerpo de error semántico, esta función lo devuelve igual como éxito.
- **No emite audit log**: a diferencia de `clean-phone-vippo`, que sí audita `phone.cleaned`, esta lectura no deja rastro en `audit_log`.
- Se usa típicamente antes de un alta (`license-register-activate`) para verificar si el teléfono del admin ya está registrado en Trebol.
