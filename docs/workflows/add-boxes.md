---
sidebar_position: 3
title: Agregar cajas
---

# Workflow · Agregar cajas

Incrementa `total_boxes` en una licencia activa, llamando a la API ViPPO con `cv_merchant`.

## Ruta directa

Operations / Maintainer agregan cajas sin pasar por revisión.

[`addBoxesDirect()`](../api-reference/services.md#addboxesdirect) hace 2 cosas:

1. INSERT `license_requests` con:
   - `request_type='add_boxes'`
   - `status='approved'` (bypass)
   - `target_license_id`, `add_boxes_quantity`, `add_boxes_sucursales`
   - `approved_by`, `approved_at = now()`

2. Invoca `license-add-boxes` con el `request_id` recién creado.

## Ruta vía workflow

Como Vendedor o Comercial puede iniciar:

1. Crear `license_requests` con `request_type='add_boxes'`, `status='pending_review'`.
2. Comercial revisa → `pending_approval`.
3. Operaciones aprueba → invoca `license-add-boxes`.

## Diagrama

```mermaid
sequenceDiagram
    actor ops
    participant ui
    participant fn as license-add-boxes
    participant vippo
    participant db

    ops->>ui: click "Agregar cajas" en /licenses/:id
    ui->>db: INSERT license_requests<br/>type=add_boxes status=approved
    db-->>ui: request_id
    ui->>fn: invoke({ request_id })
    fn->>db: SELECT license_requests + licenses
    Note over fn: Valida: target_license_id, quantity≥1, license.active, cv_merchant exists
    fn->>vippo: POST /agregar<br/>{ cv_merchant, quantity, sucursales }
    vippo-->>fn: { rtn:0, ... }
    fn->>db: UPDATE licenses total_boxes += qty
    fn->>db: UPDATE request status=completed
    fn->>db: INSERT audit_log<br/>old_data.total_boxes, new_data.total_boxes
    fn-->>ui: { license_id, total_boxes, added }
```

## Edge function `license-add-boxes`

[Source](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-add-boxes/index.ts):

1. Verifica caller y rol.
2. SELECT solicitud (`request_type='add_boxes'`, status `approved | pending_approval`).
3. Validaciones:
   - `target_license_id` no nulo.
   - `add_boxes_quantity ≥ 1`.
4. SELECT licenses target. Verifica `status='active'` y `cv_merchant` presente.
5. `POST /agregar` con flat body:
   ```json
   {
     "cv_merchant": "<string>",
     "quantity": "<string>",
     "sucursales": "true" | "false"
   }
   ```
6. Si éxito: UPDATE licenses (`total_boxes += quantity`), UPDATE request → `completed`.
7. Audit log `license.boxes_added`.

## Validaciones de negocio

| Check | Motivo |
|-------|--------|
| `target_license_id` requerido | Sin licencia objetivo no hay dónde agregar. |
| `quantity ≥ 1` | Cantidad mínima razonable. |
| `license.status = 'active'` | No se agregan cajas a suspendidas. |
| `license.cv_merchant` presente | Sin `cv_merchant` el API ViPPO no sabe a qué comercio agregar. |

## Errores

| Error | HTTP |
|-------|------|
| `add_boxes request missing target_license_id` | 400 |
| `add_boxes_quantity must be >= 1` | 400 |
| `Target license not found` | 404 |
| `Target license is not active` | 409 |
| `Target license has no cv_merchant` | 422 |
| `Error al agregar cajas (/agregar)` | 502 |

## Inconsistencia potencial

Si `POST /agregar` éxito pero el `UPDATE licenses` falla:
- El comercio tiene cajas en ViPPO externo
- DB local muestra menos cajas que las reales

La edge function devuelve error explícito: `"Boxes added externally but failed to update license row"`. Maintainer debe corregir la fila DB manualmente.

## Lecturas relacionadas

- [Edge function: license-add-boxes](../edge-functions/license-add-boxes.md)
- [Manual Operaciones · Agregar cajas](../user-manual/operaciones/agregar-cajas.md)
