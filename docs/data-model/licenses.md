---
sidebar_position: 3
title: licenses
---

# Tabla `licenses`

Licencias activas/suspendidas. Una por `identification` (RIF/cédula del comercio).

## Schema

```sql
CREATE TABLE licenses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id        uuid REFERENCES license_requests(id),
  -- Merchant data (denormalized)
  merchant_name     text NOT NULL,
  identification    text,                  -- nullable + no único (ver mig. 014/015)
  first_name        text NOT NULL,
  last_name         text NOT NULL,
  email             text NOT NULL,
  phone             text NOT NULL,
  bank              text NOT NULL,
  bank_account      text,
  admin_pwd         text,                  -- nullable (mig. 014; solo lo llena esta app, no el sync)
  api_smart         boolean NOT NULL DEFAULT true,
  api_change        boolean NOT NULL DEFAULT false,
  api_charge        boolean NOT NULL DEFAULT false,
  api_validate      boolean NOT NULL DEFAULT false,
  credential_1      jsonb,
  credential_name_1 text,
  credential_2      jsonb,
  credential_name_2 text,
  -- Vippo external API response
  result            text,
  apikey_c2p        text,
  apikey_p2c        text,
  cv_merchant       text,
  -- Status & boxes
  status            text NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active', 'suspended', 'blocked', 'pending_activation')),
  total_boxes       int NOT NULL DEFAULT 1,
  created_by        uuid REFERENCES profiles(id),
  updated_by        uuid REFERENCES profiles(id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_licenses_status         ON licenses(status);
CREATE INDEX idx_licenses_identification ON licenses(identification);  -- no único (mig. 015)
CREATE INDEX idx_licenses_created_by     ON licenses(created_by);
-- Clave única real del upsert de `licenses-sync` (mig. 014). NULL admite múltiples filas.
CREATE UNIQUE INDEX licenses_cv_merchant_uidx ON licenses(cv_merchant);
```

:::info Clave única: `cv_merchant`, no `identification`
Originalmente `identification` (RIF/cédula) era `NOT NULL UNIQUE`. Para soportar [`licenses-sync`](../edge-functions/licenses-sync.md) (que espeja merchants de Trebol donde el RIF se repite entre comercios y no siempre hay `identification`/`admin_pwd`), las migraciones 014/015 hicieron ambos columnas nullable y movieron la unicidad a **`cv_merchant`**.
:::

## Columnas

### Snapshot del comercio

Se denormaliza al momento de creación para lecturas rápidas. Si el comercio cambia datos, se actualizan acá vía edge function (no se reescribe la solicitud original).

| Columna | Tipo | Notas |
|---------|------|-------|
| `merchant_name` | text | Razón social. |
| `identification` | text | RIF o cédula. **Nullable y NO único** (mig. 014/015) — el sync de Trebol trae RIFs repetidos. |
| `first_name` / `last_name` | text | Persona contacto. |
| `email` / `phone` | text | Contacto. |
| `bank` / `bank_account` | text | Código de banco (ver `src/constants/banks.ts`). |
| `admin_pwd` | text | **Sensible**, nullable. Password del panel admin del comercio. Solo lo llena esta app; `licenses-sync` nunca lo toca. |
| `api_smart` / `api_change` / `api_charge` / `api_validate` | boolean | Flags de permisos API. |
| `credential_1` / `credential_2` | jsonb | `{ apikey: string }` o vacío. |
| `credential_name_1` / `credential_name_2` | text | Nombre legible de cada credencial. |

### Respuesta de API ViPPO

Llenadas por la edge function `license-register-activate` después del `POST /crear`:

| Columna | Tipo | Notas |
|---------|------|-------|
| `result` | text | Mensaje del API ViPPO. |
| `apikey_c2p` | text | API key consumer-to-provider. |
| `apikey_p2c` | text | API key provider-to-consumer. |
| `cv_merchant` | text **UK** | ID interno ViPPO. **Clave única real** de la tabla (upsert del sync). Necesario para `add_boxes`, `suspender` y los `*-dispatch`. |

### Workflow

| Columna | Tipo | Notas |
|---------|------|-------|
| `status` | text check | 4 valores (espejo de Trebol `estatus_merchant`, mig. 013): `active` (Activo), `suspended` (Suspendido), `blocked` (Bloqueado, terminal), `pending_activation` (Sin activar). Lo cambian `license-suspend`, `license-set-status` y `licenses-sync`. |
| `total_boxes` | int | Default 1. Incrementado por `license-add-boxes`. |
| `request_id` | uuid FK | La solicitud que originó esta licencia (tipo `creation`). |
| `created_by` / `updated_by` | uuid FK | Quién creó/actualizó (auditoría). |

## RLS Policies

| Acción | Quién | Notas |
|--------|-------|-------|
| `SELECT` | Cualquier usuario activo | `current_user_status() = 'active'` |
| `INSERT` | _nadie_ | Solo service role (edge `license-register-activate`) |
| `UPDATE` | Operations + Maintainer | Direct status changes (poco común; el flujo normal va por edge functions) |
| `DELETE` | _nadie_ | Las licencias no se borran. Se suspenden. |

## Mapeo TypeScript

```ts
// src/types/license.ts
interface License {
  id: string
  requestId?: string
  merchant: Merchant
  status: 'active' | 'suspended' | 'blocked' | 'pending_activation'  // LicenseStatus
  totalBoxes: number
  cvMerchant?: string
  activation?: {
    result?: string
    apikey_c2p?: string
    apikey_p2c?: string
    cv_merchant?: string
  }
  createdBy?: string
  createdAt: string
  updatedAt: string
}
```

`rowToLicense()` en [`license.service.ts:6`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts#L6) hace el mapeo desde la fila Postgres.
