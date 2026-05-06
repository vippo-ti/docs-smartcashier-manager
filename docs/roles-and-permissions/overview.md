---
sidebar_position: 1
title: Visión general
---

# Roles y permisos

El sistema define 4 roles. Cada usuario tiene exactamente uno (`profiles.role`).

## Matriz roles × acciones

| Acción | Vendedor | Comercial | Operaciones | Maintainer |
|--------|:--------:|:---------:|:-----------:|:----------:|
| Ver dashboard de licencias | ✅ | ✅ | ✅ | ✅ |
| Crear solicitud de licencia | ✅ | — | ✅ _(directo)_ | ✅ _(directo)_ |
| Ver propias solicitudes | ✅ | _(ve todas)_ | _(ve todas)_ | _(ve todas)_ |
| Ver todas las solicitudes | — | ✅ | ✅ | ✅ |
| Revisar solicitud (`pending_review` → `pending_approval`/`rejected`) | — | ✅ | — | ✅ |
| Aprobar solicitud (`pending_approval` → `approved`/`rejected`) | — | — | ✅ | ✅ |
| Suspender licencia activa | — | — | ✅ | ✅ |
| Agregar cajas | — | — | ✅ _(directo)_ | ✅ _(directo)_ |
| Ver audit log | _(solo propios)_ | — | ✅ _(todos)_ | ✅ _(todos)_ |
| Gestionar usuarios (activar / rol / password) | — | — | — | ✅ |
| Override de cualquier solicitud | — | — | — | ✅ |

## Mapeo a rutas

```mermaid
flowchart TD
    s[seller] --> r1[/dashboard]
    s --> r2[/licenses/new]
    s --> r3[/licenses/:id]

    cm[commercial_manager] --> r1
    cm --> r3
    cm --> r4[/requests]
    cm --> r5[/requests/:id]

    om[operations_manager] --> r1
    om --> r2
    om --> r3
    om --> r4
    om --> r5
    om --> r6[/audit]

    mt[maintainer] --> r1
    mt --> r2
    mt --> r3
    mt --> r4
    mt --> r5
    mt --> r6
    mt --> r7[/users]
```

## Cómo se enforza

**Doble capa:**

1. **Frontend** (`ProtectedRoute` con `allowedRoles`): mejora la UX redirigiendo a usuarios sin permiso. **No es seguridad** — un usuario malicioso puede saltarla via DevTools.
2. **Postgres RLS**: el control real. Si el frontend falla, Postgres devuelve 0 filas o error 403.

Ver [Flujo de auth](../architecture/auth-flow.md) y [RLS Policies](../data-model/rls-policies.md).

## Etiquetas en UI (español)

```ts
// src/types/auth.ts
export const ROLE_LABELS: Record<UserRole, string> = {
  seller: 'Vendedor',
  commercial_manager: 'Gerencia Comercial',
  operations_manager: 'Gerencia Operaciones',
  maintainer: 'Maintainer',
}
```

## Ciclo de vida de un usuario

1. **Signup** (`/signup`) → trigger crea `profiles` con `status='inactive'` y `role='seller'`.
2. **Inactive pending** → el usuario ve `/inactive-pending` y no puede operar.
3. **Maintainer activa** → vía `/users` cambia `status='active'` y opcionalmente `role`.
4. **Email de activación** → enviado por edge `user-update` con el rol asignado.
5. **Login operativo** → ya puede acceder a las rutas según su rol.

## Páginas detalladas por rol

- [Vendedor](./seller.md)
- [Gerencia Comercial](./commercial-manager.md)
- [Gerencia Operaciones](./operations-manager.md)
- [Maintainer](./maintainer.md)
