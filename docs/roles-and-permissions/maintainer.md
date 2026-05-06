---
sidebar_position: 5
title: Maintainer
---

# Maintainer

Superrol. Combinación de todos los demás + gestión de usuarios.

## Capacidades

Todo lo que pueden seller, commercial_manager y operations_manager, **más**:

- **Gestionar usuarios** vía `/users`:
  - Activar/desactivar (`status`).
  - Cambiar rol (`role`).
  - Resetear password.
- **Override** de cualquier solicitud sin importar su estado actual:
  - Mover una solicitud `rejected` a otro estado.
  - Editar campos de solicitudes ya aprobadas.
- Ver y eliminar **cualquier draft** (incluyendo de otros usuarios).
- Acceso completo al audit log.

## Restricciones

- **No puede modificar su propio perfil** (`profiles: maintainer update others` exige `id ≠ auth.uid()`). Esto previene auto-degradación accidental.
- Si solo hay un maintainer activo, debe pedir a otro maintainer (o intervención DB directa) para cambiar su propio rol/status/password.

## Rutas accesibles

Todas las rutas del sistema:

| Ruta | Componente |
|------|-----------|
| `/dashboard` | `DashboardPage` |
| `/licenses/new` | `CreateLicensePage` |
| `/licenses/:id` | `LicenseDetailPage` |
| `/requests` | `RequestsPage` |
| `/requests/:id` | `RequestDetailPage` |
| `/users` | `UserManagementPage` |
| `/audit` | `AuditLogPage` |

## Edge function exclusiva

`user-update`:

```typescript
requireRole(caller, ['maintainer'])
```

Solo maintainer puede invocarla. Inputs (Zod):

```ts
{
  user_id: z.string().uuid(),
  status?: 'active' | 'inactive',
  role?: 'seller' | 'commercial_manager' | 'operations_manager' | 'maintainer',
  password?: z.string().min(8).max(128),
}
```

Si `status` cambia de `inactive → active`, además:
- Llama a `auth.admin.updateUserById({ email_confirm: true })`.
- Envía email de bienvenida con el rol asignado.

## Auditoría

Cada acción de maintainer queda en `audit_log` con `user_role='maintainer'`. Los managers pueden ver estas entradas.

## Manual paso-a-paso

→ [Manual de Usuario · Maintainer](../user-manual/mantenedor/intro.md)
