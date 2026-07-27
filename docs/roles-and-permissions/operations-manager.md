---
sidebar_position: 4
title: Gerencia Operaciones (operations_manager)
---

# Gerencia Operaciones (`operations_manager`)

Aprobador final. Único rol (junto con maintainer) que dispara las llamadas a la API ViPPO externa.

## Capacidades

- Ver dashboard, licencias, solicitudes.
- **Aprobar/rechazar** solicitudes en `pending_approval`:
  - Aprobar `creation` → invoca `license-register-activate` → crea licencia con apikeys.
  - Aprobar `add_boxes` → invoca `license-add-boxes` → incrementa `total_boxes`.
  - Aprobar `suspension` → invoca `license-suspend` → marca licencia como `suspended`.
- **Suspender** licencia activa directamente (sin pasar por workflow) desde `/licenses/:id`.
- **Agregar cajas** directamente vía `addBoxesDirect()` (insert con status `approved` + invoke).
- **Aprobar cambios admin** ([`admin_change_requests`](../data-model/admin-change-requests.md)) en `pending_approval` → disparan `license-set-status`, `license-update-config`, `license-update-bank`, `license-update-api`, o los `*-dispatch` de sucursal/caja/cajero.
- **Resetear `admin_pwd`** de un comercio (acción directa, `license-reset-admin-pwd`).
- **Consultar reportes** (`/reports`) — sigue vigente, gateado a `['operations_manager', 'maintainer']` en el router (`ROUTES.REPORTS`).
- Crear solicitudes propias con bypass de workflow.
- Agrupar licencias bajo una entidad contratante (`license_groups`) al crearlas o desde `/licenses/:id` — puede crear y editar grupos, no eliminarlos.
- Enviar feedback desde `/feedback` y ver **únicamente su propio** historial; recibe notificaciones (resolución, broadcasts del maintainer) en la campana in-app.

Los datos de catálogos (estados, tipos, bancos, roles, tasas, etc.) siguen llegando al UI de Operaciones — `CashiersTab` los usa para poblar sus selects, llamando a la edge function `catalogs` directamente — pero **la pantalla `/admin/catalogs` ya no es accesible**.

## Restricciones

- No puede gestionar usuarios (eso es maintainer).
- No puede modificar perfiles propios ni ajenos.
- Aprueba/rechaza solo `pending_approval`. No retrocede solicitudes ya rejected/completed.
- **Sin acceso a `/audit`** (migración 018 dejó el SELECT-all de `audit_log` solo a maintainer; sigue viendo sus propias entradas vía la policy `audit_log: read own`).
- **Sin acceso a `/admin/catalogs`** (la pantalla quedó restringida a maintainer; los datos siguen disponibles para los selects del UI de Operaciones vía la edge function `catalogs`).
- **Sin acceso a la matriz de pruebas QA** (`/qa`, `/qa/plantilla`, `/qa/:id`) — son exclusivas de `maintainer` en el router, pese a que ops es el otro rol "elevado" del sistema. No asumir acceso solo porque tiene `/reports` o el bypass de workflow.
- **Sin acceso a reportes programados** (`/admin/scheduled-reports`) — igual de exclusivo a `maintainer`; no confundir con `/reports` (consulta puntual), que sí tiene.
- No puede eliminar grupos de licencias (`license_groups`) ni ver/gestionar feedback ajeno — ambas quedan reservadas a `maintainer`.

## Flujo típico

```mermaid
flowchart LR
    a[Login] --> b[/requests]
    b --> c[Filtrar pending_approval]
    c --> d[Click solicitud]
    d --> e[/requests/:id]
    e --> f{Decisión}
    f -- aprobar --> g[Modal approve<br/>+ notas]
    g --> h[UPDATE approved]
    h --> i[Edge fn según request_type]
    i --> j[API ViPPO externa]
    j --> k[INSERT licenses + UPDATE completed]
    f -- rechazar --> l[Modal reject<br/>+ razón]
    l --> m[UPDATE rejected]
```

## Rutas accesibles

| Ruta | Componente |
|------|-----------|
| `/dashboard` | `DashboardPage` |
| `/licenses/new` | `CreateLicensePage` (puede crear directo) |
| `/licenses/:id` | `LicenseDetailPage` (con botón Suspender / Add Boxes) |
| `/requests` | `RequestsPage` |
| `/requests/:id` | `RequestDetailPage` |
| `/reports` | `ReportsPage` |
| `/feedback` | `FeedbackPage` _(filtrado por RLS a propio)_ |

## Edge functions invocadas

| Acción | Edge function |
|--------|---------------|
| Aprobar `creation` | `license-register-activate` |
| Aprobar `add_boxes` | `license-add-boxes` |
| Aprobar `suspension` | `license-suspend` |
| Suspender directo | `license-suspend` |
| Add boxes directo | `license-add-boxes` |
| Aprobar `status_change` | `license-set-status` |
| Aprobar `config_update` | `license-update-config` |
| Aprobar `bank_update` | `license-update-bank` |
| Aprobar `api_toggle` | `license-update-api` |
| Aprobar `branch_change` / `cashdesk_change` / `cashier_change` | `branch-dispatch` / `cashdesk-dispatch` / `cashier-dispatch` |
| Reset admin_pwd (directo) | `license-reset-admin-pwd` |

Todas exigen rol ∈ `['operations_manager', 'maintainer']` vía `requireRole(...)`. Ver el catálogo completo en [Edge Functions](../edge-functions/overview.md).

## Manual paso-a-paso

→ [Manual de Usuario · Gerencia Operaciones](../user-manual/operaciones/intro.md)
