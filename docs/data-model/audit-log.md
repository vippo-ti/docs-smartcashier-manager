---
sidebar_position: 6
title: audit_log
---

# Tabla `audit_log`

Registro append-only de cada acción material en el sistema. Escrita exclusivamente por edge functions con service role.

## Schema

```sql
CREATE TABLE audit_log (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid REFERENCES profiles(id),
  user_role   text,
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   text,
  old_data    jsonb,
  new_data    jsonb,
  metadata    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_user_id    ON audit_log(user_id);
CREATE INDEX idx_audit_action     ON audit_log(action);
CREATE INDEX idx_audit_entity     ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_created_at ON audit_log(created_at DESC);
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `id` | bigint identity | PK auto-incremental. |
| `user_id` | uuid FK | Quien disparó la acción. NULL si servicio interno. |
| `user_role` | text | Snapshot del rol al momento de la acción. |
| `action` | text | Convención `<entity>.<verb>` (ver tabla abajo). |
| `entity_type` | text | `license` / `license_request` / `profile`. |
| `entity_id` | text | UUID de la fila afectada (string para flexibilidad). |
| `old_data` | jsonb | Estado previo (para UPDATEs). |
| `new_data` | jsonb | Estado nuevo. |
| `metadata` | jsonb | Detalles extra: respuesta de API ViPPO, HTTP status, reason, request_id, etc. |
| `created_at` | timestamptz | `now()`. |

## Convención de `action`

| Action | Cuándo |
|--------|--------|
| `license.created` | Edge `license-register-activate` completa exitoso. |
| `license.agregar.failed` | `POST /agregar` falla. |
| `license.crear.failed` | `POST /crear` falla. |
| `license.suspended` | Edge `license-suspend` completa. |
| `license.suspend.failed` | `POST /suspender` falla. |
| `license.boxes_added` | Edge `license-add-boxes` completa. |
| `license.boxes_added.failed` | `POST /agregar` (boxes) falla. |
| `user.updated` | Edge `user-update` completa. |

## RLS Policies

| Policy | Acción | Quién |
|--------|--------|-------|
| `audit_log: read own` | `SELECT` | El propio usuario para sus entries (`user_id = auth.uid()` + `current_user_status() = 'active'`) |
| `audit_log: maintainer read all` | `SELECT` | Solo `maintainer` activos (todos los entries) |
| _ninguna_ | `INSERT` / `UPDATE` / `DELETE` | Nadie desde la API. Solo service role vía edge functions |

:::note Migración 018
La policy previa `audit_log: ops+ read all` (que daba SELECT-all a `operations_manager` + `maintainer`) fue eliminada por [`018_audit_log_maintainer_only.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/018_audit_log_maintainer_only.sql) y reemplazada por `audit_log: maintainer read all`. Operations conserva acceso a sus propias entradas vía `audit_log: read own`.
:::

## Append-only

No hay UPDATE ni DELETE policies. La tabla es inmutable.

Si una corrección es necesaria (raro), se inserta una nueva fila tipo `audit.correction` con `metadata.corrects = <id>`.

## UI

Página [`/audit`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/pages/AuditLogPage.tsx) (solo Maintainer; ver migración 018):

- Listado paginado por `created_at DESC`.
- Filtros por action, entity_type, user.
- Click en una fila → modal con `old_data` / `new_data` / `metadata` formateados como JSON.

Servicio: [`getAuditLog(limit)`](../api-reference/services.md#getauditlog) en `license.service.ts`.
