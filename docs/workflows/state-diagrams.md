---
sidebar_position: 5
title: Diagramas de estados
---

# Diagramas de estados

Resumen visual de las máquinas de estado del sistema.

## License Request (workflow general)

```mermaid
stateDiagram-v2
    [*] --> pending_review : seller insert<br/>(o ops/maintainer en bypass)
    pending_review --> pending_approval : commercial_manager approve
    pending_review --> rejected : commercial_manager reject
    pending_approval --> approved : operations_manager approve
    pending_approval --> rejected : operations_manager reject
    approved --> completed : edge fn ejecuta exitosamente
    approved --> approved : edge fn falla<br/>(retry posible)
    rejected --> [*]
    completed --> [*]
```

Maintainer puede mover de cualquier estado a cualquier estado (RLS policy `license_requests: maintainer update all`).

## Admin Change Request

Workflow paralelo para mutaciones sobre entidades de Trebol (`merchant_license` / `cashdesk` / `cashier` / `branch`), **sin participación del vendedor**. Detalle en [Cambios admin](./admin-change-requests.md).

```mermaid
stateDiagram-v2
    [*] --> pending_review : commercial_manager crea
    [*] --> pending_approval : ops/maintainer crea<br/>(bypass directo)
    pending_review --> pending_approval : commercial_manager aprueba revisión
    pending_review --> rejected : commercial_manager rechaza
    pending_approval --> approved : operations_manager aprueba
    pending_approval --> rejected : operations_manager rechaza
    approved --> completed : edge fn (lambda OK)
    approved --> failed : edge fn (lambda error)
    rejected --> [*]
    completed --> [*]
    failed --> [*]
```

`completed` / `failed` los escribe la edge function vía service role (no hay policy RLS). Maintainer puede mover cualquier fila (RLS policy `admin_change_requests: maintainer update all`).

## License (status)

Cuatro estados, espejo de `parametros_merchant.estatus_merchant` en Trebol. `licenses-sync` reconcilia el universo completo desde Trebol; las transiciones puntuales pasan por edge functions.

```mermaid
stateDiagram-v2
    [*] --> pending_activation : licenses-sync<br/>(Sin activar en Trebol)
    [*] --> active : edge license-register-activate INSERT
    pending_activation --> active : licenses-sync / license-set-status
    active --> suspended : edge license-suspend<br/>o license-set-status (Suspendido)
    suspended --> active : edge license-set-status (Activo)
    active --> blocked : edge license-set-status (Bloqueado)
    suspended --> blocked : edge license-set-status (Bloqueado)
    pending_activation --> blocked : edge license-set-status (Bloqueado)
    note right of blocked : 'blocked' es terminal.<br/>No hay transición de salida vía edge fn.
```

- `pending_activation` ↔ `active` ↔ `suspended` son reversibles vía `license-set-status` (mapea `estatus_merchant` Trebol → `licenses.status`).
- `license-suspend` es el flujo legacy single-direction (active → suspended); `license-set-status` es la máquina de estados completa.
- `licenses-sync` puede escribir cualquier estado al reconciliar contra Trebol (fuente de verdad).
- `blocked` es terminal: ninguna edge function lo saca de ahí.

## Profile (status)

```mermaid
stateDiagram-v2
    [*] --> inactive : signup<br/>(trigger handle_new_user)
    inactive --> active : Maintainer activa<br/>(edge user-update)
    active --> inactive : Maintainer desactiva<br/>(edge user-update)
    note right of active : RLS exige active en TODAS las policies
```

## Profile (role)

```mermaid
stateDiagram-v2
    [*] --> seller : default en signup
    seller --> commercial_manager : Maintainer
    seller --> operations_manager : Maintainer
    seller --> maintainer : Maintainer
    commercial_manager --> seller : Maintainer
    commercial_manager --> operations_manager : Maintainer
    commercial_manager --> maintainer : Maintainer
    operations_manager --> seller : Maintainer
    operations_manager --> commercial_manager : Maintainer
    operations_manager --> maintainer : Maintainer
    maintainer --> seller : OTRO Maintainer
    maintainer --> commercial_manager : OTRO Maintainer
    maintainer --> operations_manager : OTRO Maintainer
    note right of maintainer : Maintainer no puede modificarse a sí mismo.<br/>Necesita otro Maintainer.
```

## Add Boxes (sub-flow de License Request)

```mermaid
sequenceDiagram
    participant req as license_requests<br/>type=add_boxes
    participant lic as licenses
    participant audit as audit_log

    Note over req: status=pending_review (seller)<br/>o status=approved (ops bypass)
    req->>req: pasa workflow
    req->>req: status=approved
    req->>lic: edge fn UPDATE total_boxes += quantity
    lic-->>req: total_boxes nuevo
    req->>req: status=completed
    req->>audit: action=license.boxes_added
```

## Suspension (sub-flow)

```mermaid
sequenceDiagram
    participant req as license_requests<br/>type=suspension
    participant lic as licenses
    participant audit

    Note over req: ruta workflow O directa
    req->>req: status=approved
    req->>lic: edge fn UPDATE status='suspended'
    req->>req: status=completed
    req->>audit: action=license.suspended<br/>old_data.status=active
```

## Edge function execution

Patrón común al grueso de las 21 edge functions (el orden exacto de los códigos de error varía por función):

```mermaid
flowchart TD
    a[Request entra] --> b{handleCors}
    b -->|preflight| z[200 OK]
    b -->|otra| c[verifyCallerAndGetProfile]
    c -->|JWT inválido| e1[401]
    c -->|profile.status≠active| e2[401]
    c -->|ok| d[requireRole]
    d -->|rol no permitido| e3[403]
    d -->|ok| f[parse body]
    f -->|inválido| e4[400]
    f -->|ok| g[Lógica de negocio]
    g -->|API ViPPO falla| h1[writeAuditLog *.failed]
    h1 --> e5[502]
    g -->|DB falla| e6[500]
    g -->|éxito| h2[writeAuditLog success]
    h2 --> z2[200 OK + body]
```

> **Nota — funciones de dispatch (`admin_change_requests`):** las edge functions del workflow de [Cambios admin](./admin-change-requests.md) (`license-set-status`, `license-update-*`, `*-dispatch`) envuelven verificación de caller, rol, parse y validación dentro de un único `try`. Un fallo de auth/rol/validación es un `throw` que cae al `catch` final y se devuelve como **HTTP 500** (no 401/403/400), porque no se retorna en línea. (Verificado en código.) Solo `request_id ausente` y los mismatches de `entity_type`/`payload` que se chequean explícitamente antes del `throw` devuelven 400; el resto cae al 500 genérico.
