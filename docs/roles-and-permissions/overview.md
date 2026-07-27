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
| Crear solicitud de licencia (`/licenses/new`) | ✅ _(→ `pending_review`)_ | ✅ _(directo → `pending_approval`)_ | ✅ _(directo → `approved`)_ | ✅ _(directo → `approved`)_ |
| Ver propias solicitudes | ✅ | _(ve todas)_ | _(ve todas)_ | _(ve todas)_ |
| Ver todas las solicitudes | — | ✅ | ✅ | ✅ |
| Revisar solicitud (`pending_review` → `pending_approval`/`rejected`) | — | ✅ | — | ✅ |
| Aprobar solicitud (`pending_approval` → `approved`/`rejected`) | — | — | ✅ | ✅ |
| Suspender licencia activa | — | — | ✅ | ✅ |
| Agregar cajas | — | — | ✅ _(directo)_ | ✅ _(directo)_ |
| Revisar cambios admin (`admin_change_requests`) | — | ✅ | — | ✅ |
| Aprobar cambios admin (estado/config/banco/API · sucursal/caja/cajero) | — | — | ✅ | ✅ |
| Consultar reportes (`/reports`) | — | — | ✅ | ✅ |
| Ver listas embebidas (sucursales/cajas/cajeros) _(read-only edge fns)_ | — | ✅ | ✅ | ✅ |
| Ver catálogos del sistema en `/admin/catalogs` | — | — | — | ✅ |
| Consumir la edge fn `catalogs` para selects del UI | — | ✅ | ✅ | ✅ |
| Ver audit log | _(solo propios)_ | _(solo propios)_ | _(solo propios)_ | ✅ _(todos)_ |
| Gestionar usuarios (activar / rol / password) | — | — | — | ✅ |
| Override de cualquier solicitud | — | — | — | ✅ |
| Agrupar licencias bajo una entidad contratante (`license_groups`: crear/editar) | ✅ | ✅ | ✅ | ✅ |
| Eliminar un grupo de licencias | — | — | — | ✅ |
| Enviar feedback / reportar error o sugerencia (`/feedback`) | ✅ | ✅ | ✅ | ✅ |
| Ver **únicamente propio** historial de feedback | ✅ | ✅ | ✅ | _(ve todo)_ |
| Gestionar feedback (triage Kanban, resolver, subtareas, asignar prioridad/urgencia) | — | — | — | ✅ |
| Recibir notificaciones broadcast (campana in-app) | ✅ | ✅ | ✅ | ✅ |
| Enviar notificaciones broadcast (a roles y/o usuarios puntuales) | — | — | — | ✅ |
| Ver matriz de pruebas QA (`/qa`, `/qa/plantilla`, `/qa/:id`) | — | — | — | ✅ |
| Configurar reportes programados por email (`/admin/scheduled-reports`) | — | — | — | ✅ |
| MFA (TOTP) obligatorio para iniciar sesión | — | — | — | ✅ |

> Existen **dos workflows de aprobación**: `license_requests` (licencias propias de Supabase) y [`admin_change_requests`](../data-model/admin-change-requests.md) (cambios sobre entidades de Trebol: estado, config, banco, toggles de API, sucursales, cajas, cajeros). Ambos siguen el patrón seller/comercial → ops/maintainer, salvo que en `admin_change_requests` **el seller no participa**. Desde la migración `025`, `commercial_manager` también puede crear una solicitud de licencia directamente en `/licenses/new` — a diferencia del seller (que cae en `pending_review` y requiere revisión comercial), la suya nace en `pending_approval` porque el propio comercial ya cumplió ese paso.

> El formulario de creación de licencia (`/licenses/new`, `CreateLicenseForm`) arma sus campos de credenciales bancarias dinámicamente desde `bank_credential_definitions` (legible por cualquier usuario autenticado, migración `029`) — aplica a los cuatro roles que pueden llegar a ese formulario.

## Mapeo a rutas

```mermaid
flowchart TD
    s[seller] --> r1[/dashboard]
    s --> r2[/licenses/new]
    s --> r3[/licenses/:id]
    s --> r4[/requests]
    s --> r5[/requests/:id]
    s --> r10[/feedback]

    cm[commercial_manager] --> r1
    cm --> r2
    cm --> r3
    cm --> r4
    cm --> r5
    cm --> r10

    om[operations_manager] --> r1
    om --> r2
    om --> r3
    om --> r4
    om --> r5
    om --> r6r[/reports]
    om --> r10

    mt[maintainer] --> r1
    mt --> r2
    mt --> r3
    mt --> r4
    mt --> r5
    mt --> r6r
    mt --> r7[/users]
    mt --> r8[/admin/catalogs]
    mt --> r9[/audit]
    mt --> r10
    mt --> r11[/qa]
    mt --> r12[/qa/plantilla]
    mt --> r13[/qa/:id]
    mt --> r14[/admin/scheduled-reports]
```

`/feedback` no tiene `allowedRoles` — cualquier usuario autenticado activo llega, pero RLS limita qué ve: no-maintainers solo su propio feedback (`Users can insert/read own feedback`); solo `maintainer` puede leer y actualizar todo (`Maintainer can update all feedback`), incluyendo subtareas (migración `040`). `/qa`, `/qa/plantilla`, `/qa/:id` y `/admin/scheduled-reports` están gateados a `maintainer` en el router — ver [Maintainer](./maintainer.md).

## Cómo se enforza

**Doble capa:**

1. **Frontend** (`ProtectedRoute` con `allowedRoles`): mejora la UX redirigiendo a usuarios sin permiso. **No es seguridad** — un usuario malicioso puede saltarla via DevTools.
2. **Postgres RLS**: el control real. Si el frontend falla, Postgres devuelve 0 filas o error 403.

Ver [Flujo de auth](../architecture/auth-flow.md) y [RLS Policies](../data-model/rls-policies.md).

**Tercera capa, solo para `maintainer`**: MFA (TOTP) obligatorio. `MFA_REQUIRED_ROLES` (`src/types/auth.ts`) solo incluye `maintainer` — el resto de roles nunca ve las pantallas de enrolamiento/challenge. El detalle de AAL1/AAL2 y el gate del router está en [Maintainer](./maintainer.md) y, con más profundidad, en [Flujo de auth](../architecture/auth-flow.md).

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
