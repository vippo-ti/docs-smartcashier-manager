---
sidebar_position: 3
title: Gerencia Comercial (commercial_manager)
---

# Gerencia Comercial (`commercial_manager`)

Primer filtro del workflow. Revisa solicitudes recién creadas por vendedores.

## Capacidades

- Ver el dashboard de licencias.
- Ver **todas** las solicitudes (no solo las propias).
- Revisar solicitudes en `pending_review`:
  - **Aprobar**: cambia status a `pending_approval` y registra `reviewed_by`, `reviewed_at`, `review_notes`.
  - **Rechazar**: cambia status a `rejected` y registra `rejected_by`, `rejected_at`, `rejection_reason`.
- **Crear y revisar** cambios admin ([`admin_change_requests`](../data-model/admin-change-requests.md)): inserta en `pending_review` y los mueve a `pending_approval`/`rejected` (la aprobación final es de ops/maintainer).
- Ver detalles de licencias.
- Lectura de catálogos y listas (`catalogs`, `branches-list`, `cashdesks-list`, `cashiers-list`, `license-extras`) — esas edge fns incluyen `commercial_manager` en sus roles permitidos.

## Restricciones

- No puede crear solicitudes (debe hacerlo el seller).
- No puede aprobar solicitudes en `pending_approval` (eso es ops).
- No puede mover una solicitud fuera del estado `pending_review`.
- No puede gestionar usuarios ni ver audit log.

## Flujo típico

```mermaid
flowchart LR
    a[Login] --> b[/requests]
    b --> c[Filtrar pending_review]
    c --> d[Click solicitud]
    d --> e[/requests/:id]
    e --> f{Decisión}
    f -- aprobar --> g[Modal review<br/>+ notas]
    g --> h[UPDATE pending_approval]
    f -- rechazar --> i[Modal review<br/>+ razón]
    i --> j[UPDATE rejected]
```

## Rutas accesibles

| Ruta | Componente |
|------|-----------|
| `/dashboard` | `DashboardPage` |
| `/licenses/:id` | `LicenseDetailPage` |
| `/requests` | `RequestsPage` |
| `/requests/:id` | `RequestDetailPage` |

## RLS aplicada

Al ver `/requests`:

```sql
-- Lee TODAS las solicitudes
SELECT * FROM license_requests
WHERE current_user_role() = 'commercial_manager'
  AND current_user_status() = 'active';
```

Al aprobar una:

```sql
-- Solo permite UPDATE si status='pending_review' y nuevo status ∈ {pending_approval, rejected}
UPDATE license_requests
SET status = 'pending_approval', reviewed_by = ..., review_notes = ...
WHERE id = $1
  AND status = 'pending_review';  -- enforced por la policy
```

## Manual paso-a-paso

→ [Manual de Usuario · Gerencia Comercial](../user-manual/comercial/intro.md)
