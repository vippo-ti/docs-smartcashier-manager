---
sidebar_position: 4
title: license_requests
---

# Tabla `license_requests`

El corazón del workflow. Almacena cada solicitud y su progreso a través de la state machine.

## Schema (post-migrations)

```sql
CREATE TABLE license_requests (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_type        text NOT NULL CHECK (request_type IN ('creation', 'suspension', 'add_boxes')),
  -- Quién la creó
  requested_by        uuid NOT NULL REFERENCES profiles(id),
  requested_by_role   text NOT NULL,
  -- Estado del workflow
  status              text NOT NULL DEFAULT 'pending_review'
                        CHECK (status IN ('pending_review', 'pending_approval', 'approved', 'rejected', 'completed')),
  -- Etapa de revisión (commercial_manager)
  reviewed_by         uuid REFERENCES profiles(id),
  reviewed_at         timestamptz,
  review_notes        text,
  -- Etapa de aprobación (operations_manager)
  approved_by         uuid REFERENCES profiles(id),
  approved_at         timestamptz,
  approval_notes      text,
  -- Rechazo
  rejected_by         uuid REFERENCES profiles(id),
  rejected_at         timestamptz,
  rejection_reason    text,
  -- Snapshot del comercio (NULL para add_boxes)
  merchant_name       text,
  identification      text,
  first_name          text,
  last_name           text,
  email               text,
  phone               text,
  bank                text,
  bank_account        text,
  admin_pwd           text,
  api_smart           boolean NOT NULL DEFAULT true,
  api_change          boolean NOT NULL DEFAULT false,
  api_charge          boolean NOT NULL DEFAULT false,
  api_validate        boolean NOT NULL DEFAULT false,
  credential_apikey   text,
  credential_name_1   text,
  credential_apikey_2 text,   -- migration 017 · Banesco "transferencia inmediata"
  credential_name_2   text,   -- migration 017 · fijo a 'validate' para Banesco
  -- add_boxes
  add_boxes_quantity  int,
  add_boxes_sucursales boolean,
  -- Targets
  target_license_id   uuid REFERENCES licenses(id),
  license_id          uuid REFERENCES licenses(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_lr_status         ON license_requests(status);
CREATE INDEX idx_lr_type           ON license_requests(request_type);
CREATE INDEX idx_lr_requested_by   ON license_requests(requested_by);
CREATE INDEX idx_lr_identification ON license_requests(identification);
```

## Tipos de solicitud

| `request_type` | Para qué | Edge function al aprobar |
|---------------|----------|--------------------------|
| `creation` | Nueva licencia para un comercio que aún no existe | `license-register-activate` |
| `suspension` | Suspender una licencia existente | `license-suspend` |
| `add_boxes` | Agregar cajas a una licencia activa | `license-add-boxes` |

## State machine

```mermaid
stateDiagram-v2
    [*] --> pending_review : seller insert
    pending_review --> pending_approval : commercial_manager approve
    pending_review --> rejected : commercial_manager reject
    pending_approval --> approved : operations_manager approve
    pending_approval --> rejected : operations_manager reject
    approved --> completed : edge function executes successfully
    rejected --> [*]
    completed --> [*]
```

Cada transición está restringida por una RLS policy con `WITH CHECK`. Ver [RLS](./rls-policies.md).

## Bypass workflow (ops/maintainer)

`operations_manager` y `maintainer` tienen una policy de `INSERT` que les permite crear filas directamente con `status` distinto a `pending_review` (ver [RLS](./rls-policies.md)). Esto se usa por:

- `addBoxesDirect()` en [`license.service.ts:172`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts#L172) — inserta como `approved` y dispara la edge fn.
- Maintainer override desde UI en casos excepcionales.

## Snapshot del comercio

Las columnas `merchant_name`, `identification`, etc. son una **copia inmutable** del payload submitido. Si el seller corrige algo después de creada la solicitud, **debe rechazar la actual y crear una nueva**. Esto preserva el audit.

Para `request_type='add_boxes'` estas columnas son `NULL` (migration 007 dropped NOT NULLs). El payload relevante vive en `add_boxes_quantity` y `add_boxes_sucursales`.

## Foreign keys cruzados con `licenses`

- `target_license_id` — para `suspension` o `add_boxes`, referencia la licencia objetivo.
- `license_id` — la licencia resultante (solo para `creation`, llenado por la edge function tras éxito).

## RLS Policies

| Acción | Quién | Restricción |
|--------|-------|-------------|
| `SELECT` | Seller | Solo las propias (`requested_by = auth.uid()`) |
| `SELECT` | Commercial / Ops / Maintainer | Todas (si `status='active'` en profile) |
| `INSERT` | Seller | `requested_by = auth.uid()` |
| `INSERT` | Ops / Maintainer | Cualquier status (bypass workflow) |
| `UPDATE` | Commercial | `pending_review → pending_approval | rejected` |
| `UPDATE` | Operations | `pending_approval → approved | rejected` |
| `UPDATE` | Maintainer | Cualquier estado |

Detalle completo: [RLS Policies](./rls-policies.md).

## Mapeo TypeScript

```ts
// src/types/license.ts
type RequestStatus = 'pending_review' | 'pending_approval' | 'approved' | 'rejected' | 'completed'
type RequestType = 'creation' | 'suspension' | 'add_boxes'

interface LicenseRequest {
  id: string
  requestType: RequestType
  requestedBy: string
  requestedByRole: string
  requestedByEmail?: string
  status: RequestStatus
  reviewedBy?: string
  reviewedAt?: string
  reviewNotes?: string
  approvedBy?: string
  approvedAt?: string
  approvalNotes?: string
  rejectedBy?: string
  rejectedAt?: string
  rejectionReason?: string
  // merchant snapshot
  merchantName: string
  identification: string
  // ...
  credentialApikey?: string
  credentialName1?: string
  credentialApikey2?: string   // Banesco-only
  credentialName2?: string     // Banesco-only ('validate')
  addBoxesQuantity?: number
  addBoxesSucursales?: boolean
  targetLicenseId?: string
  licenseId?: string
  createdAt: string
  updatedAt: string
}
```
