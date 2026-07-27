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
- **Acceso exclusivo a `/audit`** — desde la migración 018 solo `maintainer` puede leer todo el `audit_log` (Operaciones perdió ese acceso).
- **Acceso exclusivo a `/admin/catalogs`** — la pantalla quedó gateada a maintainer; el resto de roles ve los catálogos solo embebidos en los selects (vía la edge function `catalogs`).
- **Matriz de pruebas QA, acceso exclusivo** (`/qa`, `/qa/plantilla`, `/qa/:id` → `QaDeploymentsPage`, `QaTemplatePage`, `QaDeploymentDetailPage`): crea deployments (snapshot de la plantilla de producto), ejecuta/cierra/reabre pruebas por banco, sube evidencia al bucket privado `qa-evidence` y genera el PDF de reporte. Cierre/reapertura solo vía la edge function `qa-deployment-lifecycle`; RLS bloquea que el cliente escriba `status='closed'` directamente. Ver detalle de la spec en `docs/superpowers/specs/2026-06-12-qa-test-matrix-design.md` (repo de la app) y el resto del modelo de datos en [Matriz QA](../data-model/qa-test-matrix.md) si existe esa página.
- **Reportes programados, acceso exclusivo** (`/admin/scheduled-reports` → `ScheduledReportsPage`): configura envío recurrente (diario/semanal/mensual) de los 5 reportes legacy de Vippo a un email, vía edge function `scheduled-reports` (valida rol) + `pg_cron` (`manage_schedule_cron`) que dispara `scheduled-reports-runner`. Aditivo al sistema legacy hardcoded, no lo reemplaza.
- **Enviar notificaciones broadcast** (`SendBroadcastModal`, disponible en la topbar solo para maintainer): mensaje libre a uno o varios roles y/o usuarios puntuales, persistido en `feedback_notifications` (`type='broadcast'`, migración 044) y entregado por la misma campana in-app que ya usan las notificaciones de feedback.
- **Gestión completa de feedback** (`/feedback`, vista Kanban o lista): a diferencia del resto de roles (que solo ven/crean su propio feedback), maintainer lee y actualiza **todo** el feedback — cambia estado, prioridad, urgencia, factibilidad, notas de análisis y resolución, y gestiona subtareas de planificación/desarrollo/pruebas/producción (policies `Maintainer can read/update all feedback`, `feedback_subtasks: maintainer write`).
- **Eliminar grupos de licencias** (`license_groups`) — crear/editar un grupo es de cualquier rol que pueda crear licencias, pero borrar uno es exclusivo de maintainer (policy `license_groups: delete`).

## MFA (TOTP) obligatorio

`maintainer` es el **único rol** para el que la autenticación multifactor es requerida — `MFA_REQUIRED_ROLES` en `src/types/auth.ts` vale `["maintainer"]`. El resto de roles nunca ve las pantallas de MFA (`roleRequiresMfa(role)` devuelve `false`).

- El router aplica un gate AAL1/AAL2 en `ProtectedRoute`: si el usuario es maintainer y aún no tiene un factor TOTP verificado, se le redirige a `/mfa/setup` (`MfaSetupPage`, enrolamiento — genera QR + secret); si ya tiene un factor pero su sesión sigue en AAL1, se le redirige a `/mfa/challenge` (`MfaChallengePage`, ingreso del código TOTP para subir a AAL2). Ambas rutas usan un `MfaGate` propio (no el `ProtectedRoute` normal) porque el usuario todavía no llegó a AAL2 cuando las visita.
- Solo tras verificar el código (`verifyMfaChallenge`, AAL2) puede acceder al resto de rutas protegidas — el gate se aplica antes que cualquier chequeo de `allowedRoles`.
- Explicación completa del flujo (estados `MfaStatus`, `getAal`, enroll/unenroll, AAL1 vs AAL2) en [Flujo de auth](../architecture/auth-flow.md) — no se duplica aquí.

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
| `/reports` | `ReportsPage` |
| `/admin/catalogs` | `CatalogsPage` |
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

Cada acción de maintainer queda en `audit_log` con `user_role='maintainer'`. Desde la migración 018 **solo maintainer** puede leer todo el log (policy `audit_log: maintainer read all`); el resto de roles solo ve sus propias entradas vía `audit_log: read own`.

## Manual paso-a-paso

→ [Manual de Usuario · Maintainer](../user-manual/mantenedor/intro.md)
