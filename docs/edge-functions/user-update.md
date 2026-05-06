---
sidebar_position: 5
title: user-update
---

# `user-update`

Modifica un usuario. Solo Maintainer puede invocarla. Combina cambios de `status`, `role` y/o `password` en una sola transacción y registra audit log.

## Endpoint

```
POST /functions/v1/user-update
```

## Auth

- Roles: **`maintainer` exclusivamente**.
- profile.status='active'.

## Request body (validado con Zod)

```ts
{
  user_id: string,                    // uuid (required)
  status?: 'active' | 'inactive',
  role?: 'seller' | 'commercial_manager' | 'operations_manager' | 'maintainer',
  password?: string                   // 8-128 chars
}
```

Validación adicional (Zod `.refine`):
- Al menos uno de `status`, `role`, `password` debe estar presente.
- `user_id ≠ caller.id` (no puede modificarse a sí mismo — chequeado antes de Zod en código).

## Response (200)

```ts
{
  ok: true,
  changed: string[],       // ['status', 'role', 'password'] subset
  email_sent: boolean      // true si se envió email de activación
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `<zod-error>` | Body inválido |
| 400 | `Cannot modify your own account` | user_id = caller.id |
| 401 | Auth errors | |
| 403 | Role check fail | No es maintainer |
| 404 | `User not found` | user_id inexistente |
| 500 | `Failed to update password` | auth.admin error |
| 500 | `Failed to update profile` | DB error |

## Lógica

1. **Auth + requireRole(['maintainer'])**.
2. **Zod parse** del body.
3. **Anti-self-modification**: `if (body.user_id === caller.id) return 400`.
4. **SELECT** profile actual (oldProfile).
5. **Si password**: `auth.admin.updateUserById(user_id, { password })`. Push 'password' a `changed`.
6. **Si status o role cambian** vs oldProfile: UPDATE profiles. Push los cambios a `changed`.
7. **Si activación** (`oldProfile.status='inactive' && body.status='active'`):
   - `auth.admin.updateUserById(user_id, { email_confirm: true })`. Auto-confirma email para que pueda hacer login inmediato sin click en email.
8. **Si activación**, también `sendActivationEmail({ to, fullName, role })`. Errores de email se loguean a stderr pero no fallan la request.
9. **Audit log**:
    ```ts
    {
      action: 'user.updated',
      entity_type: 'profile',
      entity_id: body.user_id,
      old_data: { status: oldProfile.status, role: oldProfile.role },
      new_data: { status: ..., role: ... },
      metadata: {
        target_email: oldProfile.email,
        changed,
        email_sent: emailSent
      }
    }
    ```
10. Return `{ ok: true, changed, email_sent }`.

## Notas de seguridad

- **No expone `password` en audit log**. Solo el flag `'password'` en `metadata.changed`.
- **No invalida JWT al desactivar**. El usuario desactivado seguirá teniendo un JWT válido pero **toda query a Postgres falla por RLS** (`current_user_status() != 'active'`). En la práctica su sesión queda inutilizable.
- **Email de activación es best-effort**. Si el provider de email falla, el usuario igual queda activado.

## Source

[`supabase/functions/user-update/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/user-update/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/user-update \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"user_id":"<uuid>","status":"active","role":"operations_manager"}'
```
