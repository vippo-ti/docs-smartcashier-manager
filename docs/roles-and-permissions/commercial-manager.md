---
sidebar_position: 3
title: Gerencia Comercial (commercial_manager)
---

# Gerencia Comercial (`commercial_manager`)

Primer filtro del workflow. Revisa solicitudes recién creadas por vendedores.

## Capacidades

- Ver el dashboard de licencias.
- Ver **todas** las solicitudes (no solo las propias).
- **Crear solicitudes de licencia directamente** desde `/licenses/new` (migración `025`): a diferencia del seller, su solicitud nace en `pending_approval`, no en `pending_review` — el propio comercial ya cumplió el paso de revisión, así que va directo a la cola de ops/maintainer. RLS: `license_requests: commercial_manager insert` exige `requested_by = auth.uid()` y `status = 'pending_approval'`.
- Revisar solicitudes en `pending_review` (las creadas por sellers):
  - **Aprobar**: cambia status a `pending_approval` y registra `reviewed_by`, `reviewed_at`, `review_notes`.
  - **Rechazar**: cambia status a `rejected` y registra `rejected_by`, `rejected_at`, `rejection_reason`.
- **Crear y revisar** cambios admin ([`admin_change_requests`](../data-model/admin-change-requests.md)): inserta en `pending_review` y los mueve a `pending_approval`/`rejected` (la aprobación final es de ops/maintainer).
- Ver detalles de licencias.
- Lectura de catálogos y listas (`catalogs`, `branches-list`, `cashdesks-list`, `cashiers-list`, `license-extras`) — esas edge fns incluyen `commercial_manager` en sus roles permitidos.
- Agrupar licencias bajo una entidad contratante (`license_groups`) al crearlas o desde `/licenses/:id` — puede crear y editar grupos, no eliminarlos.
- Enviar feedback desde `/feedback` y ver **únicamente su propio** historial; recibe notificaciones (resolución, broadcasts del maintainer) en la campana in-app.

## Restricciones

- No puede aprobar solicitudes en `pending_approval` propias o ajenas creadas por sellers (eso es ops/maintainer) — su propia solicitud directa entra ya en `pending_approval`, pero **no puede auto-aprobarla**.
- No puede mover una solicitud fuera del flujo `pending_review`/`pending_approval` esperado.
- No puede gestionar usuarios ni ver audit log.
- No puede acceder a `/admin/catalogs`, `/qa` ni `/admin/scheduled-reports` (exclusivos de maintainer).
- No puede eliminar grupos de licencias ni ver/gestionar feedback ajeno.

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
| `/licenses/new` | `CreateLicensePage` (crea directo a `pending_approval`) |
| `/licenses/:id` | `LicenseDetailPage` |
| `/requests` | `RequestsPage` |
| `/requests/:id` | `RequestDetailPage` |
| `/feedback` | `FeedbackPage` _(filtrado por RLS a propio)_ |

## RLS aplicada

Al crear una solicitud desde `/licenses/new`:

```sql
-- Migración 025: solo permite insertar en pending_approval, para su propio usuario
CREATE POLICY "license_requests: commercial_manager insert"
  ON license_requests FOR INSERT
  WITH CHECK (
    current_user_role() = 'commercial_manager'
    AND current_user_status() = 'active'
    AND requested_by = auth.uid()
    AND status = 'pending_approval'
  );
```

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
