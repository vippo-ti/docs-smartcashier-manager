---
sidebar_position: 1
title: Visión general
---

# Modelo de datos

5 tablas en el schema `public`:

```mermaid
erDiagram
    auth_users ||--|| profiles : "trigger handle_new_user"
    profiles ||--o{ license_requests : "requested_by"
    profiles ||--o{ license_request_drafts : "created_by"
    profiles ||--o{ audit_log : "user_id"
    profiles ||--o{ licenses : "created_by / updated_by"
    license_requests ||--o| licenses : "license_id"
    licenses ||--o| license_requests : "request_id (creation)"
    licenses ||--o{ license_requests : "target_license_id (suspend / add_boxes)"

    profiles {
        uuid id PK
        text email
        text full_name
        text role
        text status
    }
    licenses {
        uuid id PK
        uuid request_id FK
        text identification UK
        text status
        int total_boxes
        text cv_merchant
        text apikey_c2p
        text apikey_p2c
    }
    license_requests {
        uuid id PK
        text request_type
        text status
        uuid requested_by FK
        uuid reviewed_by FK
        uuid approved_by FK
        uuid target_license_id FK
        uuid license_id FK
    }
    license_request_drafts {
        uuid id PK
        uuid created_by FK
        jsonb payload
    }
    audit_log {
        bigint id PK
        uuid user_id FK
        text action
        text entity_type
        jsonb old_data
        jsonb new_data
        jsonb metadata
    }
```

## Migrations

Las migrations viven en `supabase/migrations/` y están numeradas secuencialmente:

| # | Migration | Crea / altera |
|---|-----------|---------------|
| 001 | `001_create_profiles.sql` | Tabla `profiles`, trigger `handle_new_user`, helpers `current_user_role()`, `current_user_status()` |
| 002 | `002_create_licenses.sql` | Tabla `licenses` (FK circular pendiente) |
| 003 | `003_create_license_requests.sql` | Tabla `license_requests` + resolución FK circular |
| 004 | `004_create_audit_log.sql` | Tabla `audit_log` (append-only) |
| 005 | `005_rls_policies.sql` | Todas las RLS policies |
| 006 | `006_license_request_drafts.sql` | Tabla `license_request_drafts` + realtime |
| 007 | `007_add_boxes_workflow.sql` | Columnas `add_boxes_*` + `total_boxes` + extensión de check `request_type` |
| 008 | `008_signup_and_user_mgmt.sql` | Hardening signup trigger (search_path) + deny direct insert + maintainer no se modifica a sí mismo |
| 009 | `009_profiles_managers_read_all.sql` | Managers leen todos los profiles (necesario para joins en UI) |

## Convenciones DB

- **Inglés en todo**: tablas, columnas, valores de check, policies, comments. UI en español.
- **Snake_case** para columnas. CamelCase solo en TS.
- **`gen_random_uuid()`** para PKs uuid.
- **`timestamptz`** + `now()` para timestamps.
- **Índices explícitos** para FK y campos filtrados frecuentemente (`status`, `created_at DESC`, `entity_type+entity_id`).
- **`ON DELETE CASCADE`** solo cuando es seguro (e.g. `license_request_drafts → profiles`).

## Próximas lecturas

- [profiles](./profiles.md)
- [licenses](./licenses.md)
- [license_requests](./license-requests.md)
- [license_request_drafts](./license-request-drafts.md)
- [audit_log](./audit-log.md)
- [RLS Policies](./rls-policies.md)
