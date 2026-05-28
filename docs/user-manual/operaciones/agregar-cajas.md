---
sidebar_position: 4
title: Agregar cajas
---

# Agregar cajas a una licencia

## Objetivo

Incrementar el número de cajas (puntos de venta) que un comercio puede operar bajo su licencia ViPPO.

## Pre-requisitos

- Licencia en estado `active`.
- Licencia debe tener `cv_merchant` registrado (se llena automáticamente al activarla).
- Conocer la cantidad de cajas a agregar y si aplica a sucursales.

## Dos rutas

### Opción A — Directo (recomendado)

#### 1. Abrir la licencia

`/licenses/:id` → desplázate hasta la tarjeta de **Cajas** (`CashdesksTab`); el botón **"Agregar cajas"** vive en el header de esa tarjeta, no en el header del detalle de la licencia.

#### 2. Modal "Agregar cajas"

| Campo | Descripción |
|-------|-------------|
| Cantidad | Entero ≥ 1. Cuántas cajas adicionales. |
| Sucursales | Checkbox. Si las cajas son para sucursales separadas (afecta lógica del API ViPPO). |

#### 3. Click "Confirmar"

```mermaid
sequenceDiagram
    UI->>+DB: INSERT license_requests<br/>type=add_boxes status=approved
    DB-->>-UI: request_id
    UI->>+EdgeFn: invoke license-add-boxes
    EdgeFn->>+ViPPO: POST /agregar<br/>{ cv_merchant, quantity, sucursales }
    ViPPO-->>-EdgeFn: rtn=0
    EdgeFn->>DB: UPDATE licenses total_boxes += qty
    EdgeFn->>DB: UPDATE license_requests status='completed'
    EdgeFn->>DB: INSERT audit_log
    EdgeFn-->>UI: { license_id, total_boxes, added }
```

- Toast: "X cajas agregadas. Total: Y".
- `total_boxes` actualizado en la licencia.

### Opción B — Vía workflow

Si tu organización requiere review:

1. Crear solicitud `request_type='add_boxes'` con `target_license_id`, `add_boxes_quantity`, `add_boxes_sucursales`.
2. Pasa por `pending_review` (Comercial) → `pending_approval` (tú).
3. Apruebas → mismo edge function se ejecuta.

## Resultado esperado

- `licenses.total_boxes` incrementado.
- Comercio en ViPPO externo con cajas adicionales habilitadas.
- Audit log con `action='license.boxes_added'`, `metadata.quantity`, `metadata.sucursales`.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Target license has no cv_merchant" | Licencia incompleta (creación falló a medias) | Revisar audit log + Maintainer. |
| "add_boxes_quantity must be >= 1" | Submitiste 0 o negativo | Cantidad ≥ 1. |
| "Target license is not active" | Licencia suspendida | Reactivar primero. |
| "Error al agregar cajas (/agregar)" | API ViPPO falló | Reintentar; si persiste, Maintainer revisa. |

## Siguiente

→ [Consultar reportes](./consultar-reportes.md)
