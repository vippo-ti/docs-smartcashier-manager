---
sidebar_position: 5
title: admin_change_requests
---

# Tabla `admin_change_requests`

Workflow genérico de aprobación para cualquier mutación admin que apunta a entidades que viven en la DB externa **Trebol** (`parametros_merchant`, `parametros_cajamerchant`, `smartcashier_users`, `branch_commerce`).

Reemplaza el enfoque de "una columna por dominio" en `license_requests`. En vez de agregar `target_status`, `new_version`, etc., usa un único `payload` jsonb tipado por `change_type`. `license_requests` queda intacto para el flujo legacy (`creation` / `suspension` / `add_boxes`) contra las licencias propias de Supabase.

> **Trust boundary:** las edge functions leen esta fila por `id`, validan el `status`, y recién entonces invocan el Lambda externo. El cliente solo envía `{ request_id }`.

## Schema

```sql
CREATE TABLE admin_change_requests (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Qué se cambia
  entity_type        text NOT NULL
                       CHECK (entity_type IN ('merchant_license', 'cashdesk', 'cashier', 'branch')),
  entity_id          text NOT NULL,   -- cv_merchant / id_caja / user id / branch id (nativos de Trebol)
  change_type        text NOT NULL
                       CHECK (change_type IN (
                         'status_change', 'config_update', 'cashdesk_change',
                         'cashier_change', 'branch_change', 'bank_update', 'api_toggle')),
  payload            jsonb NOT NULL,  -- union discriminada por change_type
  -- Máquina de estados (misma forma que license_requests, más 'failed')
  status             text NOT NULL DEFAULT 'pending_review'
                       CHECK (status IN ('pending_review', 'pending_approval',
                         'approved', 'rejected', 'completed', 'failed')),
  -- Quién la creó
  requested_by       uuid NOT NULL REFERENCES profiles(id),
  requested_by_role  text NOT NULL,
  -- Revisión (commercial_manager)
  reviewed_by        uuid REFERENCES profiles(id),
  reviewed_at        timestamptz,
  review_notes       text,
  -- Aprobación (operations_manager / maintainer)
  approved_by        uuid REFERENCES profiles(id),
  approved_at        timestamptz,
  approval_notes     text,
  -- Rechazo
  rejected_by        uuid REFERENCES profiles(id),
  rejected_at        timestamptz,
  rejection_reason   text,
  -- Respuesta del lambda externo (body de éxito o sobre de error), para audit/debug
  external_response  jsonb,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_acr_status       ON admin_change_requests(status);
CREATE INDEX idx_acr_change_type  ON admin_change_requests(change_type);
CREATE INDEX idx_acr_entity       ON admin_change_requests(entity_type, entity_id);
CREATE INDEX idx_acr_requested_by ON admin_change_requests(requested_by);
CREATE INDEX idx_acr_created_at   ON admin_change_requests(created_at DESC);
```

## Columnas clave

| Columna | Tipo | Notas |
|---------|------|-------|
| `entity_type` | text check | `merchant_license`, `cashdesk`, `cashier`, `branch`. |
| `entity_id` | text | Clave **nativa de Trebol** (no un UUID de `licenses`): `cv_merchant`, `id_caja`, id de cajero o de sucursal. |
| `change_type` | text check | Discrimina la forma de `payload`. Ver tabla abajo. |
| `payload` | jsonb | Cambio propuesto. La edge function reenvía los campos relevantes al Lambda. |
| `status` | text check | Estado del workflow. `completed` / `failed` los escribe la edge function (service role). |
| `requested_by` / `requested_by_role` | uuid / text | Quién la creó y con qué rol. |
| `reviewed_*` / `approved_*` / `rejected_*` | — | Sellos de cada etapa del workflow. |
| `external_response` | jsonb | Respuesta del Lambda (éxito o error) guardada para auditoría. |

## `change_type` → edge function

| `change_type` | Edge function | `entity_type` típico |
|---------------|---------------|----------------------|
| `status_change` | [`license-set-status`](../edge-functions/license-set-status.md) | `merchant_license` |
| `config_update` | [`license-update-config`](../edge-functions/license-update-config.md) | `merchant_license` |
| `bank_update` | [`license-update-bank`](../edge-functions/license-update-bank.md) | `merchant_license` |
| `api_toggle` | [`license-update-api`](../edge-functions/license-update-api.md) | `merchant_license` |
| `branch_change` | [`branch-dispatch`](../edge-functions/branch-dispatch.md) | `branch` |
| `cashdesk_change` | [`cashdesk-dispatch`](../edge-functions/cashdesk-dispatch.md) | `cashdesk` |
| `cashier_change` | [`cashier-dispatch`](../edge-functions/cashier-dispatch.md) | `cashier` |

`bank_update` y `api_toggle` se agregaron en la migración 016. La forma exacta de cada `payload` vive en `src/types/admin-change-request.ts` (union discriminada).

## Máquina de estados

```mermaid
stateDiagram-v2
    [*] --> pending_review: commercial_manager crea
    [*] --> pending_approval: ops/maintainer crea (bypass)
    pending_review --> pending_approval: commercial_manager aprueba revisión
    pending_review --> rejected: commercial_manager rechaza
    pending_approval --> approved: ops_manager aprueba
    pending_approval --> rejected: ops_manager rechaza
    approved --> completed: edge function (lambda OK)
    approved --> failed: edge function (lambda error)
```

`completed` y `failed` son terminales y los escribe la edge function vía service role (no hay policy para esa transición).

## RLS Policies

Espeja `license_requests` pero **sin acceso de seller** — los vendedores no hacen mutaciones admin sobre entidades de Trebol.

| Acción | Quién | Restricción |
|--------|-------|-------------|
| `SELECT` | `commercial_manager`, `operations_manager`, `maintainer` (activos) | Leen todas |
| `INSERT` | `commercial_manager` | `requested_by = auth.uid()`, entra en `pending_review` |
| `INSERT` | `operations_manager`, `maintainer` | Bypass: entra directo en `pending_approval` |
| `UPDATE` | `commercial_manager` | Solo `pending_review` → `pending_approval` / `rejected` |
| `UPDATE` | `operations_manager` | Solo `pending_approval` → `approved` / `rejected` |
| `UPDATE` | `maintainer` | Cualquier fila (escape hatch) |
| transición a `completed` / `failed` | _service role_ | Solo edge functions (bypass RLS) |

Detalle de helpers (`current_user_role()` / `current_user_status()`): ver [profiles](./profiles.md) y [RLS Policies](./rls-policies.md).

## Mapeo TypeScript

```ts
// src/types/admin-change-request.ts — payload es una union discriminada por change_type
type AdminChangeEntityType = 'merchant_license' | 'cashdesk' | 'cashier' | 'branch'
type AdminChangeType =
  | 'status_change' | 'config_update' | 'cashdesk_change'
  | 'cashier_change' | 'branch_change' | 'bank_update' | 'api_toggle'
```
