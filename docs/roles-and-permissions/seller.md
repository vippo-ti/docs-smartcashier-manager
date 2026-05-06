---
sidebar_position: 2
title: Vendedor (seller)
---

# Vendedor (`seller`)

Rol con menor privilegio. Punto de entrada del workflow.

## Capacidades

- Ver el dashboard de licencias (lectura).
- Crear nuevas solicitudes de licencia (`POST /licenses/new`).
- Ver el detalle de cualquier licencia.
- Ver **únicamente sus propias solicitudes** (RLS: `requested_by = auth.uid()`).
- Guardar drafts personales para retomar después (cross-tab).

## Restricciones

- No puede ver solicitudes de otros vendedores.
- No puede revisar, aprobar ni rechazar nada.
- No puede suspender ni agregar cajas.
- No puede ver el audit log de otros usuarios.
- No puede acceder a `/requests`, `/users`, `/audit`.

## Flujo típico

```mermaid
flowchart LR
    a[Login] --> b[/dashboard]
    b --> c[Click 'Nueva licencia']
    c --> d[Completar form]
    d --> e[Submit]
    e --> f{Validación Zod}
    f -- ok --> g[INSERT license_requests<br/>status=pending_review]
    g --> h[Redirect a /requests/:id]
    f -- error --> d
```

## Rutas accesibles

| Ruta | Componente |
|------|-----------|
| `/dashboard` | `DashboardPage` |
| `/licenses/new` | `CreateLicensePage` |
| `/licenses/:id` | `LicenseDetailPage` |

## Datos visibles

Cuando un seller hace `SELECT * FROM license_requests` desde la SPA, RLS solo le devuelve:

```sql
SELECT * FROM license_requests
WHERE requested_by = auth.uid()
  AND current_user_status() = 'active';
```

## Manual paso-a-paso

→ [Manual de Usuario · Vendedor](../user-manual/vendedor/intro.md)
