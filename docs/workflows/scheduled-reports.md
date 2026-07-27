---
sidebar_position: 9
title: Reportes programados
---

# Workflow · Reportes programados

Sistema de envío recurrente por email de los **5 reportes legacy** (VALIDACIONES, VUELTOS, C2P, CREDICARD, PAYALL) generados por las Lambdas AWS existentes y entregados a destinatarios configurables desde la UI. Solo **Maintainer** puede crear/editar/pausar/borrar schedules.

:::info Aditivo, no reemplazo
El sistema legacy sigue enviando, por su cuenta, sus envíos semanales/mensuales a sus destinatarios hardcoded. Esta pantalla agrega schedules adicionales configurables — no reemplaza los envíos existentes.
:::

## Diagrama de componentes

```mermaid
flowchart LR
    A[Maintainer<br/>UI /admin/scheduled-reports] -->|GET/POST/PATCH/DELETE| B[scheduled-reports<br/>edge fn]
    B -->|INSERT/UPDATE/DELETE| C[(scheduled_reports)]
    B -->|RPC manage_schedule_cron| D[(cron.job)]
    D -->|Bearer RUNNER_SECRET| E[scheduled-reports-runner<br/>edge fn]
    E -->|POST X-Runner-Token| F[ScheduledReportsFunction<br/>VPC Lambda]
    F -->|CSV → S3| G[(S3 bucket)]
    E -->|POST X-Runner-Token| H[ScheduledReportsSenderFunction<br/>Lambda]
    H -->|presigned URLs + SES| I[Email destinatario]
    E -->|UPDATE last_sent_at| C
    B -->|audit_log| J[(audit_log)]
    E -->|audit_log| J
```

## Actores y roles

- **Maintainer** (único): crea/edita/pausa/borra schedules desde la UI. El RLS de `scheduled_reports` exige `current_user_role() = 'maintainer'`.
- **pg_cron**: job scheduler interno de Supabase, dispara el runner a la hora configurada (08:00 VET según `cron_expression`).
- **AWS Lambda #1** (`ScheduledReportsFunction`, VPC): genera los CSVs consultando la base legacy y los sube a S3.
- **AWS Lambda #2** (`ScheduledReportsSenderFunction`, sin VPC): descarga los CSVs de S3 vía presigned URLs y los envía por SES al email del schedule.

## Frecuencias disponibles

| Frecuencia | `cron_expression` | Hora de disparo |
|------------|-------------------|------------------|
| `daily` | `0 12 * * *` | 08:00 VET (12:00 UTC) cada día |
| `weekly` | `0 12 * * 1` | 08:00 VET cada lunes |
| `monthly` | `0 12 1 * *` | 08:00 VET el día 1 de cada mes |

> **Convención pg_cron UTC**: el `cron.job` corre en UTC (verificado: `current_setting('TimeZone') = 'UTC'` en el proyecto Supabase). VET es UTC-4 todo el año (sin DST), así que `0 12 * * *` UTC = 08:00 VET. Antes esto decía `0 8 * * *` (interpretado como hora VET) y disparaba a las 04:00 VET, 4 horas antes de lo esperado — bug corregido en la migración `046`.

## Estados de un schedule

```mermaid
stateDiagram-v2
    [*] --> active : POST /scheduled-reports<br/>enabled=true
    [*] --> paused : POST /scheduled-reports<br/>enabled=false
    active --> paused : PATCH enabled=false
    paused --> active : PATCH enabled=true
    active --> active : PATCH (otros campos)
    paused --> paused : PATCH (otros campos)
    active --> [*] : DELETE
    paused --> [*] : DELETE
    paused --> active : pg_cron dispara<br/>(mismo enabled=false,<br/>se skipea)
```

**Nota**: pausado vs. activo se refleja en el `cron.job` real (`cron.alter_job(active := true/false)`) — no es solo un flag en la fila. La edge function llama a `manage_schedule_cron(action='pause' | 'resume')` que traduce al `cron.alter_job` correspondiente.

## Reglas de validación (edge `scheduled-reports`)

| Campo | Validación | Error |
|-------|-----------|-------|
| `email` | Regex `^[^\s@]+@[^\s@]+\.[^\s@]+$` | `400 email inválido` |
| `frequency` | ∈ `{daily, weekly, monthly}` | `400 frequency debe ser uno de daily/weekly/monthly` |
| `report_numbers` | subset de `[1,2,3,4,5]`, dedup + sort | `400 report_numbers inválido` |
| `cv_merchant` | Matchea `^\d{5}$` o `null`/`""` | `400 cv_merchant inválido (debe ser 5 dígitos o vacío)` |
| `enabled` | boolean | (default `true` si se omite) |
| `report_numbers` ∋ `5` ∧ `cv_merchant` | **No se permite PAYALL con filtro de cuenta** | `400 PAYALL_NOT_ALLOWED_WITH_MERCHANT_FILTER` |

## Flujo end-to-end de un envío

```mermaid
sequenceDiagram
    autonumber
    participant cron as pg_cron
    participant runner as scheduled-reports-runner
    participant db as Postgres
    participant csvL as ScheduledReportsFunction (VPC)
    participant s3 as S3
    participant sndL as ScheduledReportsSenderFunction
    participant ses as AWS SES
    participant inbox as Email destinatario

    cron->>runner: POST { schedule_id }<br/>Bearer RUNNER_SECRET
    runner->>db: SELECT scheduled_reports WHERE id=?
    alt enabled = false
        runner->>db: audit scheduled_report.skipped
        runner-->>cron: { ok: true, skipped: true }
    else enabled = true
        runner->>csvL: POST { email, frequency, report_numbers, environment, cv_merchant }<br/>X-Runner-Token
        csvL->>s3: PUT CSVs (uno por reporte)
        s3-->>csvL: 200
        csvL-->>runner: { s3_keys, start_date, end_date, frequency, failed }
        runner->>sndL: POST { email, frequency, start_date, end_date, s3_keys, environment }
        sndL->>s3: GET presigned URLs
        s3-->>sndL: CSVs
        sndL->>ses: SendEmail con adjuntos
        ses-->>sndL: MessageId
        sndL-->>runner: { attachments_count, presigned_urls_count, failed }
        runner->>db: UPDATE last_sent_at = now()
        runner->>db: audit scheduled_report.sent
        runner-->>cron: { ok: true, sent_to, attachments_count, presigned_urls_count }
    end
    inbox-->>inbox: 5 CSVs adjuntos (o N según report_numbers)
```

## Edge functions

- [`scheduled-reports`](../edge-functions/scheduled-reports.md) — CRUD de la tabla `scheduled_reports` + sync con `cron.job` vía RPC `manage_schedule_cron()`.
- [`scheduled-reports-runner`](../edge-functions/scheduled-reports-runner.md) — orquestador disparado por `pg_cron`. Encadena las dos Lambdas AWS y actualiza `last_sent_at`.

## Modelo de datos

Ver [`scheduled_reports`](../data-model/scheduled-reports.md) — tabla + RLS + índices.

:::warning Tabla aún no documentada en `data-model/`
La página individual está pendiente de creación. Por ahora los campos están en [Edge · scheduled-reports](../edge-functions/scheduled-reports.md#response-200).
:::

## Migrations

| # | Migration | Crea / altera |
|---|-----------|---------------|
| `033` | `033_daily_summary_cron.sql` | Extensiones `pg_cron` + `pg_net` (prereq) |
| `034` | `034_daily_summary_schedule.sql` | Cron job predecesor (resumen diario) |
| `046` | `046_scheduled_reports.sql` | Tabla `scheduled_reports` + RPC `manage_schedule_cron()` |
| `047` | `047_scheduled_reports_merchant_filter.sql` | Columna `cv_merchant` (filtro opcional) |
| `048` | `048_fix_manage_schedule_cron.sql` | Hotfix: `cron.unschedule()` lanzaba excepción si el job no existía |
| `049` | `049_fix_manage_schedule_cron_pause.sql` | Hotfix: `pause` fallaba con "permission denied for table job" → usa `cron.alter_job()` |

> Nota: la `047` aparece **dos veces** en la lista de migraciones (`047_admin_change_types_merchant_data_update.sql` y `047_scheduled_reports_merchant_filter.sql`). Ambas comparten número de secuencia. No es typo de esta doc.

## Secrets requeridos (project-wide)

| Secret | Lo usa | Notas |
|--------|--------|-------|
| `SCHEDULED_REPORTS_RUNNER_SECRET` | `pg_cron` → runner | Bearer token, random 32B |
| `SCHEDULED_REPORTS_LAMBDA_TOKEN` | runner → Lambdas AWS | Header `X-Runner-Token` |
| `SCHEDULED_REPORTS_LAMBDA_URL_QA` / `_PROD` | URL Lambda CSV generator (VPC) | par por environment |
| `SCHEDULED_REPORTS_SENDER_URL_QA` / `_PROD` | URL Lambda sender (SES) | par por environment |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` | Firma AWS SigV4 (`aws4fetch`) | Single, no pares |

## Manual

[Manual · Reportes programados](../user-manual/mantenedor/envio-programado.md) — paso a paso desde la UI para crear, editar, pausar, reanudar y eliminar schedules.

## Limitaciones conocidas

- **No hay retry automático** si una Lambda AWS se cae a mitad de proceso. El siguiente cron lo intenta desde cero (incluyendo regenerar CSVs y reenviar emails). Esto puede causar duplicados si la Lambda #2 ya envió pero la respuesta se perdió.
- **Sin notificación al destinatario** si un schedule queda en estado "no enviado" (la fila `last_sent_at` queda en `null` y no hay side-channel alert).
- **TZ fija UTC** para `pg_cron`. Si en el futuro VET adoptara DST, el `0 12 * * *` dejaría de ser 08:00 VET.

## Siguiente

→ [Workflow · Sistema de feedback](./feedback-system.md)
