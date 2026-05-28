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
| Revisar cambios admin (`admin_change_requests`) | — | ✅ | — | ✅ |
| Aprobar cambios admin (estado/config/banco/API · sucursal/caja/cajero) | — | — | ✅ | ✅ |
| Consultar reportes | — | — | ✅ | ✅ |
| Ver listas embebidas (sucursales/cajas/cajeros) _(read-only edge fns)_ | — | ✅ | ✅ | ✅ |
| Ver catálogos del sistema en `/admin/catalogs` | — | — | — | ✅ |
| Consumir la edge fn `catalogs` para selects del UI | — | ✅ | ✅ | ✅ |
| Ver audit log | _(solo propios)_ | _(solo propios)_ | _(solo propios)_ | ✅ _(todos)_ |
| Gestionar usuarios (activar / rol / password) | — | — | — | ✅ |
| Override de cualquier solicitud | — | — | — | ✅ |

> Existen **dos workflows de aprobación**: `license_requests` (licencias propias de Supabase) y [`admin_change_requests`](../data-model/admin-change-requests.md) (cambios sobre entidades de Trebol: estado, config, banco, toggles de API, sucursales, cajas, cajeros). Ambos siguen el patrón seller/comercial → ops/maintainer, salvo que en `admin_change_requests` **el seller no participa**.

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
    om --> r6r[/reports]

    mt[maintainer] --> r1
    mt --> r2
    mt --> r3
    mt --> r4
    mt --> r5
    mt --> r6r
    mt --> r7[/users]
    mt --> r8[/admin/catalogs]
    mt --> r9[/audit]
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
