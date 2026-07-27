---
sidebar_position: 26
title: scheduled-reports
---

# `scheduled-reports`

CRUD de la tabla `public.scheduled_reports` (programación de reportes recurrentes por email). Recibe `GET` / `POST` / `PATCH` / `DELETE` desde la pantalla `/admin/scheduled-reports` (solo maintainer). Toda mutación pasa por la RPC `public.manage_schedule_cron()` que mantiene en sync la fila de DB y la entrada `cron.job` (jobname `'sched-rep-<uuid>'`).

Ver workflow en [Workflow · Reportes programados](../workflows/scheduled-reports) y manual en [Manual · Reportes programados](../user-manual/mantenedor/envio-programado.md).

## Endpoint

```
GET    /functions/v1/scheduled-reports
POST   /functions/v1/scheduled-reports
PATCH  /functions/v1/scheduled-reports?id=<uuid>     (o body.id)
DELETE /functions/v1/scheduled-reports?id=<uuid>     (o body.id)
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: **`maintainer`** (único rol permitido).
- profile.status='active'.
- Header `x-environment: qa|prod` requerido.

## Request body / query

### `POST` (crear)

```ts
{
  email: string,            // RFC-valid; lowercased y trimmed
  frequency: "daily" | "weekly" | "monthly",
  report_numbers: number[], // subset de [1,2,3,4,5]; dedupe + sort
  enabled?: boolean,        // default true
  cv_merchant?: string      // 5 dígitos exactos o null (todas las cuentas)
}
```

**Reglas de validación:**

- `email` debe matchear `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`.
- `frequency` ∈ `{daily, weekly, monthly}`.
- `report_numbers` ⊆ `{1, 2, 3, 4, 5}`, dedup + sort.
- `cv_merchant` (opcional) debe matchear `/^\d{5}$/` o ser `""`/`null` (sin filtro).
- **PAYALL (5) NO se puede combinar con `cv_merchant`**: si la request trae ambos → `400 PAYALL_NOT_ALLOWED_WITH_MERCHANT_FILTER`.

### `PATCH` (editar)

Cualquiera de los campos de POST. Si no se envía ningún campo → `400 "sin campos a actualizar"`. Aplica las mismas reglas de validación. Al cambiar `enabled`:

- `true` → `false` → `cronAction='pause'`.
- `false` → `true` → `cronAction='resume'`.
- Otros cambios → `cronAction='update'`.

Al cambiar `frequency`, se recalcula `cron_expression` con `cronFor(frequency)`.

### `DELETE`

Body o query `id`. Primero elimina el `cron.job` (vía `manage_schedule_cron('remove')`), luego la fila. **Orden importante**: borrar la fila primero dejaría un cron huérfano apuntando a un UUID inexistente.

## Response (200)

### `GET`

```ts
{ data: ScheduledReport[] }
```

donde `ScheduledReport`:

```ts
{
  id: string,
  email: string,
  frequency: "daily" | "weekly" | "monthly",
  cron_expression: string,         // "0 12 * * *" / "0 12 * * 1" / "0 12 1 * *"
  report_numbers: number[],        // sorted, dedup
  enabled: boolean,
  environment: "qa" | "prod",
  cv_merchant: string | null,      // null = todas las cuentas
  last_sent_at: string | null,
  created_by: string,
  created_at: string,
  updated_at: string
}
```

### `POST` / `PATCH`

```ts
{ data: ScheduledReport }   // 201 en POST, 200 en PATCH
```

### `DELETE`

```ts
{ ok: true }
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `email inválido` | Formato de email incorrecto |
| 400 | `frequency debe ser uno de daily/weekly/monthly` | frequency fuera del set |
| 400 | `report_numbers inválido` (debe ser subset de [1..5]) | Valor fuera de `[1,2,3,4,5]` o array vacío |
| 400 | `cv_merchant inválido (debe ser 5 dígitos o vacío)` | No matchea `/^\d{5}$/` |
| 400 | `PAYALL_NOT_ALLOWED_WITH_MERCHANT_FILTER: ...` | PAYALL (5) + cv_merchant no-null |
| 400 | `sin campos a actualizar` | PATCH con body vacío |
| 400 | `id requerido (query ?id= o body.id)` | PATCH/DELETE sin id |
| 400 | `method <X> no soportado` | Método no manejado |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized` | Rol no permitido |
| 400 | `schedule no encontrado` / `schedule pertenece a otro entorno` | PATCH/DELETE con id inválido o cross-env |
| 500 | `cron schedule fallo (rollback aplicado): <msg>` | RPC `manage_schedule_cron` falló al crear |
| 500 | `cron <action> fallo (rollback aplicado): <msg>` | RPC falló al editar (revierte la fila) |
| 500 | `cron remove fallo: <msg>` | RPC falló al borrar |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`** + **Auth + requireRole** (`['maintainer']`).
2. **Switch por método HTTP**:
   - `GET` → `listSchedules(env)` (sin filtros, devuelve todas las filas del environment).
   - `POST` → `createSchedule(caller, env, body)`.
   - `PATCH` → `updateSchedule(caller, env, id, body)`.
   - `DELETE` → `deleteSchedule(caller, env, id)`.
3. **Cada mutación**:
   - Valida el body.
   - Calcula `cron_expression` (si aplica) según `frequency`:
     - `daily` → `0 12 * * *` (08:00 VET, 12:00 UTC)
     - `weekly` → `0 12 * * 1` (lunes 08:00 VET)
     - `monthly` → `0 12 1 * *` (día 1 de cada mes 08:00 VET)
   - Hace `INSERT`/`UPDATE` en `scheduled_reports`.
   - Llama a `manage_schedule_cron(action, schedule_id, cron_expression, RUNNER_SECRET, LAMBDA_TOKEN)`. Si la RPC falla:
     - En `create` → borra la fila recién insertada (rollback) y tira error.
     - En `update` → revierte la fila a su estado previo (`Object.fromEntries(Object.keys(patch).map(k => [k, existing[k]]))`) y tira error.
   - Emite audit log (`scheduled_report.created` / `.updated` / `.paused` / `.resumed` / `.deleted`).
4. **CORS override**: este endpoint expone `Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS` (vs el default `POST` de `_shared/cors.ts`) — necesario para que el navegador permita los métodos no-POST desde la SPA.

## Secrets requeridos (project-wide)

| Secret | Lo usa |
|--------|--------|
| `SCHEDULED_REPORTS_RUNNER_SECRET` | `p_runner_secret` en la RPC `manage_schedule_cron` — el `pg_cron` job lo inyecta en el `Authorization: Bearer` cuando llama al runner. |
| `SCHEDULED_REPORTS_LAMBDA_TOKEN` | `p_lambda_token` en la RPC — header `X-Runner-Token` que el runner manda a las Lambdas AWS. |

Ambos son **single, no pares `_QA`/`_PROD`** — son credenciales de borde, no URLs de upstream.

## Source

[`supabase/functions/scheduled-reports/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/scheduled-reports/index.ts)

## Test manual

```bash
# List
curl -X GET https://<ref>.supabase.co/functions/v1/scheduled-reports \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa"

# Create
curl -X POST https://<ref>.supabase.co/functions/v1/scheduled-reports \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "ops@example.com",
    "frequency": "weekly",
    "report_numbers": [1, 2, 3, 4],
    "cv_merchant": "10015",
    "enabled": true
  }'

# Pause
curl -X PATCH "https://<ref>.supabase.co/functions/v1/scheduled-reports?id=<uuid>" \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"enabled":false}'

# Delete
curl -X DELETE "https://<ref>.supabase.co/functions/v1/scheduled-reports?id=<uuid>" \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa"
```

## Notas

- **Bug histórico documentado en el código**: `supabase-js` no lanza excepción en un error de RPC (a menos que se use `.throwOnError()`) — resuelve `{data, error}`. Si se confiara solo en el `try/catch`, un fallo de `manage_schedule_cron` quedaría silenciado y la fila se crearía sin `cron.job` real detrás. El código actual revisa explícitamente `error` antes de continuar.
- **Convención pg_cron UTC**: el `cron.job` corre en UTC (verificado: `current_setting('TimeZone') = 'UTC'` en el proyecto Supabase). VET es UTC-4 todo el año, así que `0 12 * * *` UTC = 08:00 VET. Antes del fix esto decía `0 8 * * *` (pensando en hora VET) y disparaba a las 04:00 VET, 4h antes de lo esperado.
- **`pg_cron` job name**: `sched-rep-<uuid>` (prefijo fijo + id del schedule) — permite identificarlo en queries a `cron.job`.
- **Detalle de cada Lambda**: la primera (`ScheduledReportsFunction` en VPC) genera los CSVs y los sube a S3; la segunda (`ScheduledReportsSenderFunction`, sin VPC) descarga de S3 y envía por SES. La orquestación vive en [`scheduled-reports-runner`](./scheduled-reports-runner.md).
