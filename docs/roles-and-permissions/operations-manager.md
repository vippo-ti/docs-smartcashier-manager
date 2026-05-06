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
- Crear solicitudes propias con bypass de workflow.
- Ver audit log completo.

## Restricciones

- No puede gestionar usuarios (eso es maintainer).
- No puede modificar perfiles propios ni ajenos.
- Aprueba/rechaza solo `pending_approval`. No retrocede solicitudes ya rejected/completed.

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
| `/audit` | `AuditLogPage` |

## Edge functions invocadas

| Acción | Edge function |
|--------|---------------|
| Aprobar `creation` | `license-register-activate` |
| Aprobar `add_boxes` | `license-add-boxes` |
| Aprobar `suspension` | `license-suspend` |
| Suspender directo | `license-suspend` |
| Add boxes directo | `license-add-boxes` |

Todas exigen rol ∈ `['operations_manager', 'maintainer']` vía `requireRole(...)`.

## Manual paso-a-paso

→ [Manual de Usuario · Gerencia Operaciones](../user-manual/operaciones/intro.md)
