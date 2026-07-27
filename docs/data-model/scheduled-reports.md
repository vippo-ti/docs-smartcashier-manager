---
sidebar_position: 11
title: scheduled_reports
---

# `scheduled_reports`

Schedules configurables por `maintainer` para enviar reportes legacy por email (los 5 reportes: VALIDACIONES, VUELTOS, C2P, CREDICARD, PAYALL) con frecuencia diaria/semanal/mensual y filtro opcional por cuenta de comercio. La fila de DB se mantiene en sincronía con `pg_cron.job` vía la RPC `manage_schedule_cron()` — la edge function [`scheduled-reports`](../edge-functions/scheduled-reports.md) es la única que la lee/muta desde el cliente.

Origen: migración `046_scheduled_reports.sql`. Fixes posteriores: `047_scheduled_reports_merchant_filter.sql` (filtro por `cv_merchant`), `048_fix_manage_schedule_cron.sql` (cron.unschedule no fallaba si no existía), `049_fix_manage_schedule_cron_pause.sql` (pause usa `cron.alter_job` en vez de UPDATE directo).

## Schema (estado final)

```sql
create table scheduled_reports (
  id uuid primary key default gen_random_uuid(),
  email text not null,                                  -- destinatario
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  cron_expression text not null,                        -- '0 12 * * *' (daily) | '0 12 * * 1' (weekly) | '0 12 1 * *' (monthly)
  report_numbers int[] not null,                        -- subset de [1, 2, 3, 4, 5]
  enabled boolean not null default true,
  environment text not null check (environment in ('qa', 'prod')),
  cv_merchant text,                                     -- 5 dígitos, null = todas las cuentas (mig. 047)
  last_sent_at timestamptz,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### Report numbers

| # | Reporte |
|---|---------|
| 1 | VALIDACIONES |
| 2 | VUELTOS |
| 3 | C2P |
| 4 | CREDICARD |
| 5 | PAYALL |

> **PAYALL no se combina con `cv_merchant`**: si hay filtro de cuenta, `5` se desmarca automáticamente en la UI (`EditScheduledReportModal`). Validación inline en la edge function antes del insert/update (`PAYALL_NOT_ALLOWED_WITH_MERCHANT_FILTER`).

### Cron expressions

`pg_cron` corre en UTC en este proyecto. 08:00 VET = 12:00 UTC.

| `frequency` | Cron | VET |
|-------------|------|-----|
| `daily` | `0 12 * * *` | 08:00 cada día |
| `weekly` | `0 12 * * 1` | 08:00 cada lunes |
| `monthly` | `0 12 1 * *` | 08:00 día 1 de cada mes |

## Índices / constraints

- `unique (email, frequency, environment, coalesce(cv_merchant, ''))` — no puede haber dos schedules idénticos activos para el mismo destino / frecuencia / cuenta filtrada.
- Índices sobre `(environment)` y `(email)` para las consultas del runner.

## RLS

| Operación | Rol permitido |
|-----------|---------------|
| `SELECT` | `maintainer` (único rol que ve la pantalla `/admin/scheduled-reports`) |
| `INSERT` / `UPDATE` / `DELETE` | `maintainer` |

> El cliente nunca escribe directo — siempre pasa por la edge function `scheduled-reports`, que a su vez invoca la RPC `manage_schedule_cron()`.

## `manage_schedule_cron()` RPC

Wrapper SQL sobre `cron.schedule` / `cron.alter_job` / `cron.unschedule` que mantiene `cron.job` en sync con la fila de `scheduled_reports`. Vive en migración `046`, con fixes 048/049.

Actions posibles:
- `create` — crea `cron.schedule('sched-rep-<uuid>', cron_expression, $$ net.http_post(...) $$)` con el body `{ schedule_id: '<uuid>' }` y header `Authorization: Bearer <RUNNER_SECRET>`.
- `update` — re-schedule con nueva cron expression.
- `pause` — `cron.alter_job(jobname, active := false)`.
- `resume` — `cron.alter_job(jobname, active := true)`.
- `remove` — `cron.unschedule(jobname)`.

## Flujo end-to-end

1. Maintainer crea schedule en `/admin/scheduled-reports`.
2. Frontend → `POST scheduled-reports` con body validado.
3. Edge function inserta fila en `scheduled_reports` + RPC `manage_schedule_cron({ action: 'create', ... })`.
4. Cuando se cumple la cron, `pg_cron` invoca `scheduled-reports-runner` con `Bearer <RUNNER_SECRET>` y `{ schedule_id }`.
5. Runner carga la fila, llama a las 2 Lambdas AWS (CSV generator + sender), actualiza `last_sent_at` y audita `scheduled_report.sent` o `scheduled_report.failed`.

## Storage / dependencias externas

- **AWS S3**: las Lambdas suben los CSVs a S3 con URLs prefirmadas. El sender los descarga de ahí.
- **AWS SES**: el sender envía el email final al destinatario (`schedule.email`).
- **AWS Lambda (VPC)**: `ScheduledReportsFunction` — genera los CSVs desde la base de Trebol (requiere VPC para acceder).
- **AWS Lambda (sin VPC)**: `ScheduledReportsSenderFunction` — descarga de S3 + email SES.

## Secrets

| Secret | Notas |
|--------|-------|
| `SCHEDULED_REPORTS_RUNNER_SECRET` | Bearer para `pg_cron → runner`. |
| `SCHEDULED_REPORTS_LAMBDA_TOKEN` | Token compartido con las Lambdas (header `X-Runner-Token`). |
| `SCHEDULED_REPORTS_LAMBDA_URL_QA` / `_PROD` | URL del CSV generator. |
| `SCHEDULED_REPORTS_SENDER_URL_QA` / `_PROD` | URL del sender. |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` | Credenciales AWS para SigV4. |

## Ver también

- [`scheduled-reports`](../edge-functions/scheduled-reports.md) — CRUD (gated maintainer).
- [`scheduled-reports-runner`](../edge-functions/scheduled-reports-runner.md) — orquestador de las 2 Lambdas AWS.
- [Workflow · Reportes programados (manual del usuario)](../user-manual/mantenedor/envio-programado.md)
