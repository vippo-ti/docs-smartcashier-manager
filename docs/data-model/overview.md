---
sidebar_position: 1
title: Visión general
---

# Modelo de datos

**21 tablas** en el schema `public`, repartidas en 7 clusters funcionales:

| Cluster | Tablas | Migración de origen |
|---------|--------|----------------------|
| Core (dominio de licencias) | `profiles`, `licenses`, `license_requests`, `audit_log`, `license_request_drafts`, `auth_email_throttle` | 001–011 |
| Workflow admin genérico | `admin_change_requests` | 012 |
| Matriz de pruebas QA | `qa_products`, `qa_banks`, `qa_template_tests`, `qa_deployments`, `qa_deployment_tests`, `qa_test_executions`, `qa_test_evidence` | 022 |
| Definiciones de credenciales bancarias | `bank_credential_definitions` | 026 (fixes 028/029/030/036) |
| Grupos de licencias | `license_groups` | 031 |
| Herramienta de pruebas OCR | `ocr_test_submissions` | 035 |
| Sistema de feedback | `feedback`, `feedback_notifications`, `feedback_subtasks` | 037 (evoluciona en 038/039/040/041/044/045) |
| Reportes programados | `scheduled_reports` | 046 (fixes 047/048/049) |

> 6 + 1 + 7 + 1 + 1 + 1 + 3 + 1 = **21 tablas**. Ver detalle de cada cluster en las páginas propias: [Matriz de pruebas QA](./qa-test-matrix.md), [bank_credential_definitions](./bank-credential-definitions.md), [license_groups](./license-groups.md), [ocr_test_submissions](./ocr-test-submissions.md), [Sistema de feedback](./feedback-system.md), [scheduled_reports](./scheduled-reports).

## Cluster core (dominio de licencias)

```mermaid
erDiagram
    auth_users ||--|| profiles : "trigger handle_new_user"
    profiles ||--o{ license_requests : "requested_by"
    profiles ||--o{ license_request_drafts : "created_by"
    profiles ||--o{ audit_log : "user_id"
    profiles ||--o{ licenses : "created_by / updated_by / assigned_to"
    profiles ||--o{ admin_change_requests : "requested_by"
    license_requests ||--o| licenses : "license_id"
    licenses ||--o| license_requests : "request_id (creation)"
    licenses ||--o{ license_requests : "target_license_id (suspend / add_boxes)"
    license_groups ||--o{ licenses : "group_id"
    license_groups ||--o{ license_requests : "group_id (snapshot)"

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
        text identification
        text status
        int total_boxes
        text cv_merchant UK
        text apikey_c2p
        text apikey_p2c
        text environment
        uuid assigned_to FK
        text commercial_name
        uuid group_id FK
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
        text environment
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
    admin_change_requests {
        uuid id PK
        text entity_type
        text entity_id
        text change_type
        jsonb payload
        text status
        uuid requested_by FK
        text environment
    }
    license_groups {
        uuid id PK
        text name
        text environment
    }
    auth_email_throttle {
        text email PK
        timestamptz last_sent_at
        int send_count
    }
```

> `auth_email_throttle` no tiene FKs (clave natural = `email`) y es **service-role only**: sin policies RLS, ni `anon` ni `authenticated` la tocan. La usan las edge functions `auth-request-*`.

> **`environment` (migración 021):** `licenses`, `license_requests`, `license_request_drafts` y `admin_change_requests` tienen una columna `environment` (`'qa' | 'prod'`) que separa los dos frontends (QA/Prod) que comparten este proyecto Supabase. `cv_merchant` dejó de ser único global — la unicidad real es `(cv_merchant, environment)`. El aislamiento por entorno **no se fuerza a nivel de RLS**: las edge functions son el trust boundary (leen `x-environment`, filtran, y estampan la columna en cada write). Ver `CLAUDE.md` sección "Edge Functions" y migración `021_environment_split.sql`.

> **`assigned_to` (migración 019):** asignación explícita seller → licencia (antes era implícita vía `license_requests.requested_by`). **`commercial_name` / `group_id` (migración 031):** nombre de fantasía + agrupación bajo una entidad contratante; ver [license_groups](./license-groups.md).

## Clusters de features nuevas (022–049)

Además del core, cuatro features se agregaron como clusters de tablas independientes (sin FKs cruzadas al core, salvo `created_by`/`user_id` → `profiles`):

```mermaid
erDiagram
    qa_products ||--o{ qa_banks : "product_id"
    qa_products ||--o{ qa_template_tests : "product_id"
    qa_products ||--o{ qa_deployments : "product_id"
    qa_deployments ||--o{ qa_deployment_tests : "deployment_id"
    qa_template_tests ||--o{ qa_deployment_tests : "template_test_id (snapshot)"
    qa_banks ||--o{ qa_deployment_tests : "bank_id"
    qa_deployment_tests ||--o{ qa_test_executions : "deployment_test_id"
    qa_test_executions ||--o{ qa_test_evidence : "execution_id"

    feedback ||--o{ feedback_notifications : "feedback_id (nullable desde mig. 044)"
    feedback ||--o{ feedback_subtasks : "feedback_id"

    qa_products {
        uuid id PK
        text name UK
        boolean active
    }
    qa_deployments {
        uuid id PK
        uuid product_id FK
        text status
    }
    qa_test_executions {
        uuid id PK
        text environment
        text scenario
        text status
    }
    bank_credential_definitions {
        uuid id PK
        text bank_code
        text credential_key
        jsonb field_definitions
    }
    ocr_test_submissions {
        uuid id PK
        text storage_path
        boolean ocr_success
        text feedback
    }
    feedback {
        uuid id PK
        uuid user_id FK
        text environment
        text status
        text priority
    }
    feedback_notifications {
        uuid id PK
        uuid feedback_id FK
        uuid sender_id FK
        text type
        text link_path
    }
    feedback_subtasks {
        uuid id PK
        uuid feedback_id FK
        text category
        boolean completed
    }
    scheduled_reports {
        uuid id PK
        text email
        text frequency
        integer report_numbers
        text environment
        uuid created_by FK
    }
```

`bank_credential_definitions` y `ocr_test_submissions` no tienen FKs entrantes/salientes — son tablas de metadatos/captura independientes. Detalle completo de cada cluster en su página dedicada (tabla de arriba).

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
| 010 | `010_restrict_seller_license_reads.sql` | Restringe la visibilidad de `licenses` para seller (último tightening) |
| 011 | `011_auth_email_throttle.sql` | Tabla `auth_email_throttle` (cooldown de emails reset/magic-link, service-role only) |
| 012 | `012_admin_change_requests.sql` | Tabla [`admin_change_requests`](./admin-change-requests.md) + RLS (workflow de cambios admin sobre Trebol) |
| 013 | `013_license_status_extended.sql` | `licenses.status` extendido: + `blocked` + `pending_activation` (espejo de Trebol) |
| 014 | `014_licenses_sync_relax_constraints.sql` | `admin_pwd` / `identification` nullable + unique index en `cv_merchant` (para `licenses-sync`) |
| 015 | `015_licenses_drop_identification_unique.sql` | Quita el unique de `identification` (el RIF no es único entre merchants) |
| 016 | `016_admin_change_types_extend.sql` | Nuevos `change_type`: `bank_update` + `api_toggle` |
| 017 | `017_license_requests_credential_2.sql` | `license_requests.credential_apikey_2` / `credential_name_2` (Banesco requiere 2da credencial) |
| 018 | `018_audit_log_maintainer_only.sql` | Quita SELECT-all de `operations_manager` sobre `audit_log`; solo `maintainer` conserva read-all (ver [audit_log](./audit-log.md) y [RLS Policies](./rls-policies.md)) |
| 019 | `019_licenses_assigned_to.sql` | `licenses.assigned_to` (asignación explícita seller→licencia) + trigger que bloquea a `operations_manager` cambiar el assignee |
| 020 | `020_admin_change_requests_seller.sql` | Abre `admin_change_requests` INSERT a `seller` para licencias donde es `assigned_to` |
| 021 | `021_environment_split.sql` | Columna `environment` (`qa`/`prod`) en `licenses`, `license_requests`, `license_request_drafts`, `admin_change_requests`, `audit_log` (nullable); unicidad de `cv_merchant` pasa a `(cv_merchant, environment)` |
| 022 | `022_qa_test_matrix.sql` | [Matriz de pruebas QA](./qa-test-matrix.md): 7 tablas `qa_*` + bucket privado `qa-evidence` (maintainer-only) |
| 023 | `023_allow_editing_license_requests.sql` | `operations_manager` puede editar `license_requests` no completadas |
| 024 | `024_add_cv_merchant_to_requests.sql` | `license_requests.cv_merchant` (reintentar activación si `/agregar` OK pero `/crear` falla) |
| 025 | `025_commercial_manager_insert_requests.sql` | `commercial_manager` puede insertar `license_requests` directamente |
| 026 | `026_bank_credential_definitions.sql` | Tabla [`bank_credential_definitions`](./bank-credential-definitions.md) (metadatos de campos de credenciales por banco) |
| 027 | `027_admin_change_types_bank_change.sql` | Nuevo `change_type`: `bank_change` (afiliar/actualizar/desafiliar N bancos por merchant) |
| 028 | `028_fix_bank_credential_definitions.sql` | Corrige `credential_key` de bancos 0102/0114 para matchear `entities_smartcashier_apis.name` en Trebol |
| 029 | `029_bank_credential_definitions_rls.sql` | RLS: SELECT abierto a todo `authenticated` (son solo metadatos, no sensibles) |
| 030 | `030_banesco_credential_fields.sql` | Banesco (0134): migra campos de `username`/`password` a `client_id`/`secret_id` |
| 031 | `031_add_commercial_name_and_license_groups.sql` | Tabla [`license_groups`](./license-groups.md) + `licenses.commercial_name` / `licenses.group_id` |
| 032 | `032_approval_notes_jsonb.sql` | `license_requests.approval_notes` de `text` a `jsonb` (datos estructurados de aprobación) |
| 033 | `033_daily_summary_cron.sql` | Habilita extensiones `pg_cron` + `pg_net` para scheduling |
| 034 | `034_daily_summary_schedule.sql` | Agenda el cron job del resumen diario (predecesor de `scheduled_reports`) |
| 035 | `035_ocr_test_submissions.sql` | Tabla [`ocr_test_submissions`](./ocr-test-submissions.md) + bucket público `ocr-submissions` (NO scoped por `environment`) |
| 036 | `036_fix_bdv_credential_key.sql` | BDV (0102): agrega `credential_key='apikey'` + `field_definitions` para mostrar el campo API Key |
| 037 | `037_feedback_system.sql` | [Sistema de feedback](./feedback-system.md): tablas `feedback` + `feedback_notifications` + bucket público `feedback-screenshots` + Realtime |
| 038 | `038_expand_feedback_types.sql` | `feedback.feedback_type` +4 valores: `rendimiento`, `soporte`, `logica_negocio`, `elogio` |
| 039 | `039_scalable_feedback_schema.sql` | FK `feedback.user_id` → `profiles` (antes `auth.users`); vista `feedback_users`; índices compuestos |
| 040 | `040_feedback_workflow.sql` | Rediseño de `status` (5 estados) + columnas `priority`/`urgency`/`feasible`/`analysis_notes`; tabla `feedback_subtasks` |
| 041 | `041_feedback_notification_types.sql` | `feedback_notifications.type` +`rejected`; mensajes de trigger más descriptivos |
| 042 | `042_security_hardening.sql` | Fixes de linter: `search_path` en funciones, políticas `ocr_test_submissions`, bucket `feedback-screenshots`, RLS de `auth_email_throttle` |
| 043 | `043_fix_recursion_current_user_helpers.sql` | Hotfix: revierte `current_user_role()`/`current_user_status()` a `SECURITY DEFINER` (042 los rompió → recursión infinita) |
| 044 | `044_broadcast_notifications.sql` | `feedback_notifications.feedback_id` nullable + `sender_id`; `type` +`broadcast` (maintainer envía mensajes manuales) |
| 045 | `045_notification_link.sql` | `feedback_notifications.link_path` / `link_label` (broadcast puede apuntar a una ruta in-app) |
| 046 | `046_scheduled_reports.sql` | Tabla [`scheduled_reports`](./scheduled-reports) + RPC `manage_schedule_cron()` (wrapper de `pg_cron`) |
| 047 | `047_admin_change_types_merchant_data_update.sql` | Nuevo `change_type`: `merchant_data_update` (editar datos básicos de una licencia in-place) |
| 047 | `047_scheduled_reports_merchant_filter.sql` | `scheduled_reports.cv_merchant` (filtro opcional por cuenta); unique index se amplía |
| 048 | `048_fix_manage_schedule_cron.sql` | Hotfix: `cron.unschedule()` lanzaba excepción si el job no existía → ningún schedule llegaba a crear su `cron.job` real |
| 049 | `049_fix_manage_schedule_cron_pause.sql` | Hotfix: `pause` fallaba con "permission denied for table job" → usa `cron.alter_job()` en vez de `UPDATE cron.job` directo |

> Nota: **047 existe dos veces** (`047_admin_change_types_merchant_data_update.sql` y `047_scheduled_reports_merchant_filter.sql`) — ambas migraciones llevan el mismo número de secuencia en el repo real. No es un typo de esta doc.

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
- [admin_change_requests](./admin-change-requests.md)
- [audit_log](./audit-log.md)
- [Matriz de pruebas QA](./qa-test-matrix.md)
- [bank_credential_definitions](./bank-credential-definitions.md)
- [license_groups](./license-groups.md)
- [ocr_test_submissions](./ocr-test-submissions.md)
- [Sistema de feedback](./feedback-system.md)
- [scheduled_reports](./scheduled-reports)
- [RLS Policies](./rls-policies.md)
