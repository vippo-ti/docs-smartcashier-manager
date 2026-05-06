---
sidebar_position: 2
title: Suspensión de licencia
---

# Workflow · Suspensión de licencia

Dos rutas posibles: directa (recomendada) o vía workflow.

## Ruta directa (recomendada)

Operations / Maintainer puede suspender desde el detalle de la licencia sin pasar por workflow.

```mermaid
sequenceDiagram
    actor ops as Operaciones
    participant ui
    participant fn as license-suspend
    participant vippo as API ViPPO
    participant db as Postgres

    ops->>ui: click "Suspender"
    ui->>fn: invoke({ license_id, reason })
    fn->>db: SELECT licenses
    fn->>vippo: POST /suspender { identification }
    vippo-->>fn: 200 OK
    fn->>db: UPDATE licenses status='suspended'
    fn->>db: INSERT audit_log action=license.suspended<br/>metadata.reason
    fn-->>ui: { license_id, status }
```

Frontend: [`suspendLicenseDirect()`](../api-reference/services.md#suspendlicensedirect) en `license.service.ts`.

## Ruta vía workflow

Si tu organización requiere review formal:

1. Crear solicitud `request_type='suspension'` apuntando a `target_license_id`.
2. Comercial revisa → `pending_approval`.
3. Operaciones aprueba → invoca `license-suspend` con `body.license_id = target_license_id`.

```mermaid
stateDiagram-v2
    [*] --> pending_review : seller/ops insert
    pending_review --> pending_approval : commercial approve
    pending_review --> rejected
    pending_approval --> approved : ops approve
    pending_approval --> rejected
    approved --> completed : edge fn license-suspend
    rejected --> [*]
    completed --> [*]
```

## Edge function `license-suspend`

[Source](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-suspend/index.ts):

1. `verifyCallerAndGetProfile(req)` + `requireRole(['operations_manager', 'maintainer'])`.
2. SELECT licenses por `id`. Verifica `status !== 'suspended'`.
3. `POST /suspender` a API ViPPO con `{ identification }` (flat body, **no** wrapped).
4. UPDATE `licenses.status='suspended'`, `updated_by`, `updated_at`.
5. Audit log `license.suspended` con `old_data.status='active'`, `new_data.status='suspended'`, `metadata.reason`.
6. Return `{ license_id, status: 'suspended' }`.

## Errores

| Error | HTTP | Causa |
|-------|------|-------|
| "License not found" | 404 | UUID inválido |
| "License is already suspended" | 409 | Ya estaba suspendida |
| "Error al suspender en API externa" | 502 | API ViPPO devolvió no-2xx |
| "Account not active" | 401 | Tu profile.status='inactive' |

## No hay reactivación automática

⚠️ La app **no** tiene edge function para reactivar. Para revertir:

1. Maintainer ejecuta SQL: `UPDATE licenses SET status='active' WHERE id=...`.
2. Coordinar con API ViPPO externo (depende del API).

Esto es por diseño — la suspensión se considera operación seria.

## Lecturas relacionadas

- [Edge function: license-suspend](../edge-functions/license-suspend.md)
- [Manual Operaciones · Suspender](../user-manual/operaciones/suspender-licencia.md)
