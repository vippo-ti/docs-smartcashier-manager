---
sidebar_position: 4
title: Gestión de usuarios
---

# Workflow · Gestión de usuarios

Cómo se crean, activan y modifican usuarios.

## Signup

```mermaid
sequenceDiagram
    actor user
    participant ui as /signup
    participant auth as Supabase Auth
    participant trigger as on_auth_user_created
    participant db as profiles

    user->>ui: email + password + name
    ui->>auth: signUp({ email, password, options.data.name })
    auth->>db: INSERT auth.users
    auth->>trigger: AFTER INSERT
    trigger->>db: INSERT profiles(id, email, full_name, role='seller', status='inactive')
    auth-->>ui: session JWT
    ui->>ui: setState(buildState(user))<br/>isInactive=true
    ui->>user: redirect /inactive-pending
```

Trigger [`handle_new_user()`](../data-model/profiles.md#trigger-handle_new_user) auto-crea el perfil con role default `seller` y status `inactive`.

## Activación por Maintainer

```mermaid
sequenceDiagram
    actor maintainer as Maintainer
    participant ui as /users
    participant fn as user-update
    participant authadmin as auth.admin
    participant db
    participant email as Email service

    maintainer->>ui: click usuario inactivo
    maintainer->>ui: cambia status a 'active' + opcional rol
    ui->>fn: invoke({ user_id, status:'active', role? })
    fn->>db: SELECT profile actual (oldProfile)
    fn->>db: UPDATE profiles status='active', role
    fn->>authadmin: updateUserById({ email_confirm: true })
    fn->>email: sendActivationEmail(to, fullName, role)
    fn->>db: INSERT audit_log action=user.updated
    fn-->>ui: { ok:true, changed, email_sent }
```

## Cambio de rol

Mismo edge `user-update`, solo con `role` distinto al actual:

```ts
{ user_id, role: 'operations_manager' }
```

- UPDATE `profiles.role`.
- Audit log con `old_data.role`, `new_data.role`.
- Sin email (no es activación).
- El usuario ve su nuevo menú al refrescar.

## Reset de password

Mismo edge `user-update` con `password`:

```ts
{ user_id, password: 'nueva-min-8-chars' }
```

- Llama a `auth.admin.updateUserById({ password })`.
- Audit log con `metadata.changed=['password']` (sin guardar la password).
- El usuario debe usar la nueva password en su próximo login.

## Desactivación

```ts
{ user_id, status: 'inactive' }
```

- UPDATE `profiles.status='inactive'`.
- **No se invalida JWT** explícitamente.
- RLS pasivo: todas las policies exigen `current_user_status()='active'`. Próxima query del usuario falla.
- Email no se envía en desactivación.

## Anti auto-modificación

```ts
if (body.user_id === caller.id) {
  return json({ error: 'Cannot modify your own account' }, 400)
}
```

Guarda en edge function + RLS policy `profiles: maintainer update others` que exige `id ≠ auth.uid()`.

## Cascade delete

`profiles.id REFERENCES auth.users(id) ON DELETE CASCADE`. Si un dev borra el `auth.users`, el `profiles` se va con él.

`license_request_drafts.created_by REFERENCES profiles(id) ON DELETE CASCADE`. Mismos drafts se borran.

`license_requests`, `licenses`, `audit_log` **no** son cascade — quedan con FK apuntando a NULL pero conservan el historial.

## Lecturas relacionadas

- [Edge function: user-update](../edge-functions/user-update.md)
- [Manual Maintainer · Gestionar usuarios](../user-manual/mantenedor/gestionar-usuarios.md)
- [Tabla profiles](../data-model/profiles.md)
