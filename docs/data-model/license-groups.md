---
sidebar_position: 10
title: license_groups
---

# Tabla `license_groups`

Agrupa varias [`licenses`](./licenses.md) bajo una misma entidad contratante (ej. "Grupo Fran" con varios RIFs/comercios). Junto con `licenses.commercial_name`, resuelve el caso de un cliente que opera varios merchants con RIFs distintos pero es, en la práctica, un único cliente comercial.

Origen: migración `031_add_commercial_name_and_license_groups.sql`.

:::info Solo vive en Supabase
`license_groups`, `licenses.commercial_name` y `licenses.group_id` son datos **propios de esta app** — nunca se envían a Trebol. El comentario de la migración es explícito: *"These columns live ONLY in Supabase — never sent to Trebol."*
:::

## Schema

```sql
CREATE TABLE license_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  environment text NOT NULL DEFAULT 'qa'
    CHECK (environment IN ('qa', 'prod')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_license_groups_name_environment ON license_groups(name, environment);
CREATE INDEX idx_license_groups_name ON license_groups(name);
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `name` | text | Nombre del grupo/entidad contratante. |
| `environment` | text check | `qa` \| `prod`. El mismo `name` puede existir independientemente en QA y Prod (unicidad real es `(name, environment)`, no `name` solo) — mismo patrón que `licenses.cv_merchant` desde la migración 021. |
| `created_at` / `updated_at` | timestamptz | Sin trigger de `updated_at` explícito en esta migración (a diferencia de `feedback`/`scheduled_reports`) — se actualiza desde la aplicación. |

## Columnas relacionadas en `licenses` y `license_requests`

La misma migración agrega estas columnas a ambas tablas:

```sql
ALTER TABLE licenses
  ADD COLUMN IF NOT EXISTS commercial_name text,
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES license_groups(id) ON DELETE SET NULL;

ALTER TABLE license_requests
  ADD COLUMN IF NOT EXISTS commercial_name text,
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES license_groups(id) ON DELETE SET NULL;
```

| Tabla | Columna | Notas |
|-------|---------|-------|
| `licenses` | `commercial_name` | Nombre comercial / de fantasía del negocio. No se envía a Trebol. |
| `licenses` | `group_id` | FK a `license_groups`. `ON DELETE SET NULL` — borrar un grupo no borra las licencias, solo las desagrupa. |
| `license_requests` | `commercial_name` | Snapshot del nombre comercial al momento de la solicitud (mismo patrón denormalizado que el resto de `license_requests`). |
| `license_requests` | `group_id` | Snapshot del grupo al momento de la solicitud. |

## Relaciones

```mermaid
erDiagram
    license_groups ||--o{ licenses : "group_id (ON DELETE SET NULL)"
    license_groups ||--o{ license_requests : "group_id (snapshot)"

    license_groups {
        uuid id PK
        text name
        text environment
    }
```

## RLS Policies

```sql
ALTER TABLE license_groups ENABLE ROW LEVEL SECURITY;

GRANT EXECUTE ON FUNCTION public.current_user_role TO anon;
GRANT EXECUTE ON FUNCTION public.current_user_status TO anon;
```

| Acción | Quién | Notas |
|--------|-------|-------|
| `SELECT` | Cualquier usuario activo | `current_user_status() = 'active'`, sin restricción de rol. |
| `INSERT` | `seller`, `commercial_manager`, `operations_manager`, `maintainer` (activos) | Todos los roles operativos pueden crear grupos — el comentario de la migración explica que **el seller lo necesita para su propio flujo de UX** (crear un grupo al dar de alta una licencia). |
| `UPDATE` | `seller`, `commercial_manager`, `operations_manager`, `maintainer` (activos) | Mismo motivo que INSERT: cualquier rol operativo puede renombrar un grupo. |
| `DELETE` | Solo `maintainer` (activo) | Borrar un grupo es una operación destructiva reservada al maintainer; las licencias del grupo no se borran (`ON DELETE SET NULL`). |

:::info `GRANT EXECUTE ... TO anon`
La migración agrega explícitamente `GRANT EXECUTE ON FUNCTION current_user_role/current_user_status TO anon`. Motivo documentado: estas funciones son `SECURITY DEFINER` y Supabase revoca `EXECUTE` de `PUBLIC` por defecto; sin el grant, una request `anon` fallaría con *"permission denied for function"* en vez de simplemente evaluar `NULL` (que RLS trata como `false`). Este grant es un fix de infraestructura de esta migración, no una apertura de acceso — un usuario `anon` sigue sin pasar `current_user_status() = 'active'`.
:::

## Mapeo TypeScript

Lógica de agrupación en [`src/services/group.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/group.service.ts). `commercial_name` / `group_id` se mapean junto al resto de `License` en `rowToLicense()` (`src/services/license.service.ts`) — ver [licenses](./licenses.md#mapeo-typescript).
