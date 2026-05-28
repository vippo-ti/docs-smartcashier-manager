---
sidebar_position: 2
title: Aprobar solicitudes
---

# Aprobar solicitudes en `pending_approval`

## Objetivo

Tomar la decisión final sobre solicitudes que ya pasaron revisión comercial. Tu aprobación dispara la edge function correspondiente que llama al API ViPPO externo.

## Pre-requisitos

- Solicitud en estado `pending_approval`.
- Tu cuenta activa con rol `operations_manager` o `maintainer`.

## Pasos

### 1. Abrir la bandeja

Click en **"Solicitudes"** y filtra por estado `pending_approval`.

### 2. Click en una solicitud

Detalle en `/requests/:id`. Verás:

- Datos completos del comercio.
- Notas de revisión (`review_notes`) que dejó Comercial.
- Vendedor original.
- Tipo de solicitud: `creation` / `suspension` / `add_boxes`.

### 3. Decidir

| Decisión | Botón | Resultado |
|----------|-------|-----------|
| Aprobar | "Aprobar solicitud" (verde) | Modal con notas → invoca edge fn |
| Rechazar | "Rechazar" (rojo) | Modal con razón → status `rejected` |

### 4. Si apruebas

Modal con campo **Notas de aprobación** (opcional).

> Recomendación: deja nota cuando hay algo notable — "Cliente VIP aprobado fast-track", "Verificado con compliance".

Click "Confirmar aprobación":

```mermaid
sequenceDiagram
    UI->>+DB: UPDATE license_requests<br/>status='approved'
    DB-->>-UI: OK
    UI->>+EdgeFn: invoke según request_type
    EdgeFn->>+ViPPO: POST /agregar (y /crear si creation)
    ViPPO-->>-EdgeFn: response
    EdgeFn->>DB: INSERT/UPDATE licenses
    EdgeFn->>DB: UPDATE license_requests status='completed'
    EdgeFn->>DB: INSERT audit_log
    EdgeFn-->>UI: { license_id, ... }
```

#### Por tipo

- **`creation`** → `license-register-activate`
  - 2 llamadas API: `/agregar` + `/crear`
  - Devuelve `apikey_c2p`, `apikey_p2c`, `cv_merchant`
  - Crea fila en `licenses` con `status='active'`
  - Solicitud queda `completed`

- **`suspension`** → `license-suspend`
  - 1 llamada API: `/suspender` con `identification`
  - Actualiza `licenses.status='suspended'`

- **`add_boxes`** → `license-add-boxes`
  - 1 llamada API: `/agregar` con `cv_merchant + quantity + sucursales`
  - Incrementa `licenses.total_boxes`

## Resultado esperado

- Toast verde con resumen.
- Solicitud sale de `pending_approval`.
- Si fue `creation`, ya puedes ver la nueva licencia en el Dashboard con sus apikeys.

## Si la edge function falla

Si la llamada al API ViPPO falla, verás un toast rojo con el mensaje de error. La solicitud puede quedar en estado intermedio:

- `creation`: status sigue en `approved` — puedes reintentar manualmente vía Maintainer.
- `suspension`: igual.
- `add_boxes`: igual; si externamente sí se aplicó pero la DB falló, queda inconsistencia que debe revisar Maintainer en `audit_log`.

Pídele a un Maintainer revisar el audit log (página `/audit`, restringida a maintainer) para ver detalle del fallo (`*.failed` actions).

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Error al registrar merchant (/agregar)" | API ViPPO devolvió 4xx/5xx | Reintentar en unos minutos; si persiste, Maintainer revisa secrets. |
| "Error al activar licencia (/crear)" | Comercio ya activo o datos inválidos en API | Revisar audit log, posiblemente rechazar. |
| "Target license is not active" | `add_boxes` apunta a licencia suspendida | Reactivar primero o rechazar la solicitud. |
| "License is already suspended" | `suspension` sobre licencia ya suspendida | No hacer nada o rechazar. |

## Siguiente

→ [Suspender licencia](./suspender-licencia.md)
