---
sidebar_position: 6
title: Cambios admin
---

# Workflow · Cambios admin (`admin_change_requests`)

Workflow genérico de aprobación para cualquier mutación que apunta a entidades que viven en la DB externa **Trebol** (`merchant_license` / `cashdesk` / `cashier` / `branch`). Corre en paralelo al flujo clásico de `license_requests`, pero **sin participación del vendedor**: los `seller` no hacen mutaciones admin sobre entidades de Trebol.

En vez de agregar una columna por dominio a `license_requests`, esta tabla usa un único `payload` jsonb tipado por `change_type`. La forma exacta de cada payload vive en `src/types/admin-change-request.ts` (union discriminada).

> **Trust boundary:** la edge function solo confía en `request_id` del body del cliente. Todo lo demás — `entity_id`, `payload`, `status` — lo lee de la fila `admin_change_requests` por `id` con service role.

## Diagrama de estados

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

`completed` y `failed` son terminales y los escribe la edge function vía **service role** (no existe policy RLS para esa transición). `maintainer` puede mover cualquier fila a cualquier estado (escape hatch).

## Diagrama de secuencia

```mermaid
sequenceDiagram
    autonumber
    actor commercial as Comercial
    actor ops as Operaciones
    participant ui as UI
    participant db as Postgres
    participant fn as Edge fn<br/>(dispatch por change_type)
    participant vippo as Lambda externo (Trebol)

    commercial->>ui: completa form de cambio
    ui->>db: INSERT admin_change_requests<br/>status=pending_review, payload jsonb

    commercial->>ui: review modal
    ui->>db: UPDATE status=pending_approval<br/>reviewed_by, review_notes

    ops->>ui: approve modal
    ui->>db: UPDATE status=approved<br/>approved_by, approval_notes
    ui->>fn: invoke(fn por change_type, { request_id })
    fn->>db: SELECT admin_change_requests por id<br/>(trust boundary)
    fn->>vippo: POST lambda { payload }
    alt lambda success === true
        vippo-->>fn: { success:true, ... }
        fn->>db: UPDATE status=completed, external_response
        fn->>db: INSERT audit_log action=<entity>.<change>
        fn-->>ui: 200 + body
    else lambda falla o success !== true
        vippo-->>fn: error / success:false
        fn->>db: UPDATE status=failed, external_response
        fn->>db: INSERT audit_log action=<entity>.<change>.failed
        fn-->>ui: 4xx / 502 + { error }
    end
```

## `change_type` → edge function

El dispatcher vive en `src/services/admin-change-request.service.ts` (`EDGE_FN_BY_CHANGE`). Las funciones `*-dispatch` sub-discriminan por `payload.action` internamente.

| `change_type` | Edge function | `entity_type` típico |
|---------------|---------------|----------------------|
| `status_change` | [`license-set-status`](../edge-functions/license-set-status.md) | `merchant_license` |
| `config_update` | [`license-update-config`](../edge-functions/license-update-config.md) | `merchant_license` |
| `bank_update` | [`license-update-bank`](../edge-functions/license-update-bank.md) | `merchant_license` |
| `api_toggle` | [`license-update-api`](../edge-functions/license-update-api.md) | `merchant_license` |
| `branch_change` | [`branch-dispatch`](../edge-functions/branch-dispatch.md) | `branch` |
| `cashdesk_change` | [`cashdesk-dispatch`](../edge-functions/cashdesk-dispatch.md) | `cashdesk` |
| `cashier_change` | [`cashier-dispatch`](../edge-functions/cashier-dispatch.md) | `cashier` |

`bank_update` y `api_toggle` se agregaron en la migración `016_admin_change_types_extend.sql`.

## Paso 1: Comercial crea solicitud

`createAdminChangeRequest()` en `admin-change-request.service.ts`:

```ts
INSERT INTO admin_change_requests(
  entity_type, entity_id,
  change_type, payload,        // payload tipado por change_type
  requested_by, requested_by_role,
  status='pending_review'
)
```

RLS check (migración `012_admin_change_requests.sql`): `current_user_role()='commercial_manager'` AND `current_user_status()='active'` AND `requested_by = auth.uid()`.

## Paso 2: Comercial revisa

`reviewAdminChangeRequest(id, reviewerId, 'approve'|'reject', notes)`:

```ts
// approve
UPDATE admin_change_requests
SET status='pending_approval', reviewed_by=$1, reviewed_at=now(), review_notes=$2
WHERE id=$3

// reject
UPDATE admin_change_requests
SET status='rejected', rejected_by=$1, rejected_at=now(), rejection_reason=$2
WHERE id=$3
```

RLS check: `current_user_role()='commercial_manager'` AND `current_user_status()='active'` AND `status='pending_review'` AND nuevo status ∈ `{pending_approval, rejected}`.

## Paso 3: Operaciones aprueba

`approveAdminChangeRequest(id, approverId, notes)`:

```ts
// 1. Lee change_type para saber qué edge function invocar
SELECT change_type FROM admin_change_requests WHERE id=$1

// 2. Marca como approved
UPDATE admin_change_requests
SET status='approved', approved_by=$1, approved_at=now(), approval_notes=$2
WHERE id=$3

// 3. Invoca la edge function del dispatcher (EDGE_FN_BY_CHANGE)
supabase.functions.invoke(fn, { body: { request_id } })
```

RLS check: `current_user_role()='operations_manager'` AND `current_user_status()='active'` AND `status='pending_approval'` AND nuevo status ∈ `{approved, rejected}`.

## Bypass ops/maintainer

`createAndApproveAdminChangeRequest()` espeja el patrón `suspendLicenseDirect` / `addBoxesDirect`: inserta la fila ya en `approved` (sellos `requested_by`/`approved_by` = el mismo usuario) e invoca la edge function de inmediato.

```ts
INSERT INTO admin_change_requests(
  entity_type, entity_id, change_type, payload,
  requested_by, requested_by_role,
  status='approved', approved_by, approved_at
)
supabase.functions.invoke(fn, { body: { request_id } })
```

RLS check: `current_user_role() IN ('operations_manager','maintainer')` AND `current_user_status()='active'` AND `requested_by = auth.uid()`.

## Paso 4: Edge function aplica el cambio en Trebol

Patrón común a las 7 edge functions del dispatcher (ejemplos: [`license-set-status`](../edge-functions/license-set-status.md), [`branch-dispatch`](../edge-functions/branch-dispatch.md)):

1. **`handleCors(req)`** — responde preflight.
2. **`verifyCallerAndGetProfile(req)`** + **`requireRole(['operations_manager','maintainer'])`**.
3. **Parse body** → solo `request_id` (400 si falta).
4. **`loadApprovableRequest(svc, requestId, expectedChangeType)`** (`_shared/admin-change-request.ts`):
   - Lee la fila por `id` con service role.
   - Verifica que `change_type` coincide con lo que la función maneja.
   - Verifica que `status` es approvable (`approved` o `pending_approval`); `completed`/`failed`/`rejected` son terminales (rechazo idempotente).
   - Reenvía `entity_id` y `payload` de la **fila**, nunca del body.
5. **`POST` al Lambda externo** con `x-api-key: VIPPO_API_KEY` (URL desde la secret dedicada de cada función).
6. Si `lambdaRes.ok && lambdaData.success === true`:
   - **Actualiza la tabla espejo** Supabase si aplica (ej. `license-set-status` mapea `estatus_merchant` Trebol → `licenses.status` y hace `UPDATE`; si el espejo falla, loguea pero no aborta porque Trebol ya mutó).
   - **`markRequestCompleted(svc, requestId, lambdaData)`** → `status='completed'`, guarda `external_response`.
   - **`writeAuditLog`** action `<entity>.<change>` (ej. `license.status_changed`, `branch.upsert`).
   - **Returns** 200 con el body de resultado.

## Casos de error

### Lambda externo falla o devuelve `success !== true`

- **`markRequestFailed(svc, requestId, lambdaData)`** → `status='failed'`, el cuerpo del Lambda (o sobre de error) queda guardado en `external_response`.
- Audit: `<entity>.<change>.failed` con `metadata.upstream_status` y `metadata.upstream_body`.
- HTTP de la respuesta: el status del Lambda si está en `[400,600)`, si no `502`.

### Excepción no controlada (validación, JWT, rol, lookup)

- El bloque `try` envuelve verificación de caller, rol, parse, `loadApprovableRequest` y el lookup de licencia. Cualquier `throw` cae al `catch` final, que:
  - Si ya hay `requestId`, hace `markRequestFailed(..., { error: msg })` (best-effort, swallow de error secundario).
  - Devuelve **HTTP 500** con `{ error: msg }`.
- Esto significa que los fallos de auth/rol/validación de estas funciones de dispatch salen como **500**, no como 401/403/400 — porque el error se propaga al `catch` general en lugar de retornarse en línea. (Comportamiento verificado en código.)

### Mismatch de `change_type`

- `loadApprovableRequest` lanza `change_type mismatch: row is '...', function expects '...'` → cae al catch → 500. Protege contra invocar la función equivocada para una fila.

### Espejo Supabase falla tras Lambda OK

- En `license-set-status`, si el `UPDATE licenses` falla después de que el Lambda ya mutó Trebol, se loguea `console.error` pero la respuesta sigue siendo 200 (Trebol es la fuente de verdad; la próxima `licenses-sync` reconcilia).

## Lecturas relacionadas

- [Tabla admin_change_requests](../data-model/admin-change-requests.md)
- [Edge function: license-set-status](../edge-functions/license-set-status.md)
- [Edge function: license-update-config](../edge-functions/license-update-config.md)
- [Edge function: license-update-bank](../edge-functions/license-update-bank.md)
- [Edge function: license-update-api](../edge-functions/license-update-api.md)
- [Edge function: branch-dispatch](../edge-functions/branch-dispatch.md)
- [Edge function: cashdesk-dispatch](../edge-functions/cashdesk-dispatch.md)
- [Edge function: cashier-dispatch](../edge-functions/cashier-dispatch.md)
- [Diagramas de estados](./state-diagrams.md)
</content>
</invoke>
