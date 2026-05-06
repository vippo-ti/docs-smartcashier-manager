---
sidebar_position: 1
title: Creación de licencia
---

# Workflow · Creación de licencia

Flujo completo desde que un vendedor crea una solicitud hasta que la licencia queda activa con sus apikeys.

## Diagrama de estados

```mermaid
stateDiagram-v2
    [*] --> pending_review : seller insert
    pending_review --> pending_approval : commercial_manager approve
    pending_review --> rejected : commercial_manager reject
    pending_approval --> approved : operations_manager approve
    pending_approval --> rejected : operations_manager reject
    approved --> completed : edge fn license-register-activate
    rejected --> [*]
    completed --> [*]
```

## Diagrama de secuencia

```mermaid
sequenceDiagram
    autonumber
    actor seller
    actor commercial as Comercial
    actor ops as Operaciones
    participant ui as UI
    participant db as Postgres
    participant fn as license-register-activate
    participant vippo as API ViPPO

    seller->>ui: completa form /licenses/new
    ui->>db: INSERT license_requests<br/>status=pending_review
    db-->>ui: request_id

    commercial->>ui: review modal /requests/:id
    ui->>db: UPDATE status=pending_approval<br/>reviewed_by, review_notes

    ops->>ui: approve modal /requests/:id
    ui->>db: UPDATE status=approved<br/>approved_by, approval_notes
    ui->>fn: invoke({ request_id })
    fn->>db: SELECT license_requests
    fn->>vippo: POST /agregar (merchant)
    vippo-->>fn: 200 OK
    fn->>vippo: POST /crear (merchant)
    vippo-->>fn: { rtn:0, apikey_c2p, apikey_p2c, cv_merchant, result }
    fn->>db: INSERT licenses
    fn->>db: UPDATE request status=completed, license_id
    fn->>db: INSERT audit_log action=license.created
    fn-->>ui: { license_id, cv_merchant, ... }
```

## Paso 1: Vendedor crea solicitud

[`CreateLicensePage`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/pages/CreateLicensePage.tsx) → [`createLicenseRequest()`](../api-reference/services.md#createlicenserequest):

```ts
INSERT INTO license_requests(
  request_type='creation',
  requested_by, requested_by_role,
  status='pending_review',
  merchant_name, identification, ...
)
```

RLS check: `current_user_role()='seller'` AND `requested_by = auth.uid()` AND `current_user_status()='active'`.

## Paso 2: Comercial revisa

[`ReviewRequestModal`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/requests/ReviewRequestModal.tsx) → [`reviewRequest()`](../api-reference/services.md#reviewrequest):

```ts
UPDATE license_requests
SET status='pending_approval', reviewed_by=$1, reviewed_at=now(), review_notes=$2
WHERE id=$3
```

RLS check: `current_user_role()='commercial_manager'` AND `status='pending_review'` AND nuevo status ∈ `{pending_approval, rejected}`.

## Paso 3: Operaciones aprueba

[`ApproveRequestModal`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/requests/ApproveRequestModal.tsx) → [`approveRequest()`](../api-reference/services.md#approverequest):

```ts
// 1. Lee request_type para saber qué edge function invocar
SELECT request_type, target_license_id FROM license_requests WHERE id=$1

// 2. Marca como approved
UPDATE license_requests
SET status='approved', approved_by=$1, approved_at=now(), approval_notes=$2
WHERE id=$3

// 3. Invoca edge function correspondiente
supabase.functions.invoke('license-register-activate', { body: { request_id } })
```

## Paso 4: Edge function activa con API ViPPO

`license-register-activate` ([source](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/license-register-activate/index.ts)):

1. **Verifica caller** con `verifyCallerAndGetProfile(req)` y `requireRole(['operations_manager', 'maintainer'])`.
2. **Lee la solicitud** desde DB (no confía en payload del cliente).
3. **`POST /agregar`** con merchant flat. Si falla, audit log `license.agregar.failed` y aborta.
4. **`POST /crear`** con merchant flat. Si falla o `rtn !== 0`, audit log `license.crear.failed` y aborta.
5. **INSERT licenses** con `apikey_c2p`, `apikey_p2c`, `cv_merchant`, `result`, `status='active'`.
6. **UPDATE request** → `status='completed'`, `license_id`.
7. **Audit log** `license.created` con `metadata.api_result`.
8. **Returns** `{ license_id, cv_merchant, apikey_c2p, apikey_p2c }` al UI.

## Paso 5: UI muestra licencia creada

Tras la respuesta exitosa:
- Toast: "Licencia creada exitosamente".
- Redirect a `/licenses/:id` con detalle, incluyendo:
  - APIkeys visibles en `CredentialCard`.
  - Permisos API en `ApiPermissionsIcons`.
  - Status badge `active`.
  - `total_boxes = 1`.

## Casos de error

### `/agregar` falla

- Audit: `license.agregar.failed` con `metadata.status` y `metadata.body`.
- Solicitud queda en `approved` (no avanzó a `completed`).
- Operaciones puede reintentar invocando la edge fn manualmente desde Supabase Studio o esperando UI retry (no implementado actualmente).

### `/crear` falla

- Audit: `license.crear.failed`.
- Estado: igual que arriba.
- Posible causa: comercio ya existe en ViPPO externo (idempotencia parcial). Maintainer debe investigar.

### DB INSERT fails after API success

- El comercio quedó **registrado en ViPPO** pero no en nuestra DB.
- Audit log no captura esto (estamos antes del audit en el orden).
- Maintainer debe insertar `licenses` manualmente con los datos devueltos por ViPPO.

## Lecturas relacionadas

- [Edge function: license-register-activate](../edge-functions/license-register-activate.md)
- [Tabla licenses](../data-model/licenses.md)
- [Tabla license_requests](../data-model/license-requests.md)
