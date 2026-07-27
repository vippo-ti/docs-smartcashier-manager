---
sidebar_position: 23
title: notify-user-signup
---

# `notify-user-signup`

Notifica a todos los **maintainers activos** cuando un usuario recién registrado entra al sistema (`status='inactive'` por defecto, queda pendiente de activación). Pensado para ser invocado **inmediatamente después del signUp**, antes de que el usuario tenga `status='active'`.

## Endpoint

```
POST /functions/v1/notify-user-signup
```

## Auth

- **Endpoint anónimo**: el caller acaba de hacer signUp y aún no tiene `status='active'`, por lo que **no se puede exigir JWT**. La única defensa anti-abuse es el **throttle por `user_id`** (ver abajo).
- Header `x-environment: qa|prod` requerido (lo envía el frontend al hacer el `supabase.functions.invoke` justo después del signUp; sirve para que el email contenga el link al ambiente correcto).

## Request body

```ts
{
  user_id: string   // UUID del nuevo profile
}
```

## Response (200)

```ts
// Siempre devuelve 200 (incluso en error de validación o throttle)
// fire-and-forget — no se filtra detalle al cliente
{
  ok: true,
  sent?: number   // solo presente si efectivamente se enviaron emails
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 200 | `ok: true` | Cualquier error de parseo, throttle, o send — se loguea internamente, no se filtra al cliente |

## Lógica

1. **`callerEnv = readEnvironment(req)`** (sin `verifyCallerAndGetProfile`).
2. **zod parse** del body — si falla, return `{ ok: true }` (no se filtra detalle).
3. **SELECT** `id, email, full_name, status, created_at` de `profiles` por `id`. Si no existe → `{ ok: true }`.
4. **Throttle por `created_at`**: si `Date.now() - createdMs > THROTTLE_SECONDS * 1000` (300s = 5min) → audit `user.signup.notified` con `reason: 'too_old'`, return `{ ok: true }`. Evita replay-abuse.
5. **Resuelve destinatarios** con `getActiveProfilesByRoles(['maintainer'])`. Si está vacío → audit `reason: 'no_maintainers'`, return `{ ok: true }`.
6. **Envía `sendNewUserPendingActivationEmail`** a cada maintainer (best-effort; los fallos se loguean pero no abortan).
7. **Audit** `user.signup.notified` con `user_id: p.id, user_role: 'anonymous', metadata: { reason: 'sent', sent: <n> }`.
8. Return `{ ok: true, sent }`.

## Source

[`supabase/functions/notify-user-signup/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/notify-user-signup/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/notify-user-signup \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"<uuid-del-nuevo-usuario>"}'
```

## Notas

- **Sin auth**: la única barrera es el throttle temporal. Si alguien descubre un `user_id` válido y lo postea dentro de los 5 min, dispara un envío — pero `created_at` filtra la mayoría de intentos.
- **`user_role: 'anonymous'`** en el audit — coherente con la ausencia de JWT.
- **Patrón fire-and-forget total**: incluso si el body es inválido, throttle expira, o el profile no existe, la response es siempre 200 con `{ ok: true }` para no leakear información al cliente.
- **Vinculado al signUp**: se invoca una sola vez por signup exitoso (idealmente desde el handler `onAuthStateChange` o el callback post-signup del cliente). Si el signup falla antes de insertar el profile, no llega a esta fn.
