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

## License (status)

```mermaid
stateDiagram-v2
    [*] --> active : edge license-register-activate INSERT
    active --> suspended : edge license-suspend
    suspended --> active : Maintainer SQL manual<br/>(no hay edge fn)
    note right of suspended : No hay reactivación automática.<br/>Maintainer la hace en DB.
```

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

Patrón común a las 4 edge functions:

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
