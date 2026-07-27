---
sidebar_position: 27
title: scheduled-reports-runner
---

# `scheduled-reports-runner`

Orquestador disparado por `pg_cron` cuando se cumple un schedule de `scheduled_reports`. Llama en secuencia a las dos Lambdas AWS del sistema legacy de reportes programados:

1. **`ScheduledReportsFunction`** (en VPC) — genera los CSVs y los sube a S3.
2. **`ScheduledReportsSenderFunction`** (sin VPC) — descarga de S3 y envía los CSVs adjuntos por SES al email del schedule.

**Protegido por Bearer token** porque `pg_cron` no puede enviar JWT de usuario.

## Endpoint

```
POST /functions/v1/scheduled-reports-runner
Authorization: Bearer <SCHEDULED_REPORTS_RUNNER_SECRET>
```

## Auth

- **Sin JWT de usuario**: `pg_cron` no puede emitir JWT. Protegido por **Bearer token** = `SCHEDULED_REPORTS_RUNNER_SECRET` (configurado con `supabase secrets set SCHEDULED_REPORTS_RUNNER_SECRET=<random 32B>`).
- Deploy: `supabase functions deploy scheduled-reports-runner --no-verify-jwt`.

## Request body

```ts
{
  schedule_id: string   // UUID de la fila en scheduled_reports
}
```

## Response (200)

```ts
{
  ok: true,
  schedule_id: string,
  sent_to: string,
  attachments_count: number,
  presigned_urls_count: number
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 401 | `Unauthorized` | Bearer ausente o no coincide con `SCHEDULED_REPORTS_RUNNER_SECRET` |
| 400 | `body JSON inválido` / `schedule_id requerido` | Body malformado |
| 404 | `schedule no encontrado` | No existe la fila en `scheduled_reports` |
| 500 | `Falta secret SCHEDULED_REPORTS_LAMBDA_URL_<ENV>` / `Falta secret SCHEDULED_REPORTS_SENDER_URL_<ENV>` / `Falta SCHEDULED_REPORTS_LAMBDA_TOKEN` | Secrets AWS no configurados |
| 500 | `Falta SCHEDULED_REPORTS_LAMBDA_TOKEN` | Token de las Lambdas no configurado |
| 502 | `CSV generator fallo` / `Sender fallo` + `upstream_status` | Lambda upstream devolvió no-2xx o `success: false` |
| 502 | `CSV generator no produjo archivos` | Lambda OK pero sin `s3_keys` |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **Auth por Bearer token** contra `SCHEDULED_REPORTS_RUNNER_SECRET`. Si falta o no coincide → 401.
2. **Parse body** → `schedule_id` (UUID).
3. **SELECT** la fila de `scheduled_reports` por `id` (id, email, frequency, cron_expression, report_numbers, enabled, environment, cv_merchant, last_sent_at).
4. **Si `!enabled`** → audit `scheduled_report.skipped` con `reason: 'enabled=false'`, return `{ ok: true, skipped: true }`.
5. **Resolver URLs de las Lambdas** según `schedule.environment`:
   - `SCHEDULED_REPORTS_LAMBDA_URL_QA` o `_PROD` (CSV generator, en VPC).
   - `SCHEDULED_REPORTS_SENDER_URL_QA` o `_PROD` (sender, sin VPC).
6. **Construir `AwsClient`** (`aws4fetch@1.0.20`) con `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `service: 'lambda'`, `region: AWS_REGION` (default `us-east-1`).
7. **Paso 1 — Invocar CSV generator** (VPC):
   - Body: `{ email, frequency, report_numbers, environment, cv_merchant }`.
   - Header: `X-Runner-Token: SCHEDULED_REPORTS_LAMBDA_TOKEN`.
   - Si falla o `s3_keys` vacío → audit `scheduled_report.failed` con `stage: 'csv_generator'`, return 502.
8. **Paso 2 — Invocar sender** (sin VPC):
   - Body: `{ email, frequency, start_date, end_date, environment, s3_keys }` (start/end vienen de la respuesta del CSV generator).
   - Header: `X-Runner-Token: SCHEDULED_REPORTS_LAMBDA_TOKEN`.
   - Si falla → audit `scheduled_report.failed` con `stage: 'sender'`, return 502.
9. **Update `last_sent_at`** en la fila (`new Date().toISOString()`).
10. **Audit** `scheduled_report.sent` con `metadata: { sent_to, attachments_count, presigned_urls_count, failed, csv_files, schedule_id }`.
11. Return `{ ok: true, schedule_id, sent_to, attachments_count, presigned_urls_count }`.

## Secrets requeridos (project-wide)

| Secret | Notas |
|--------|-------|
| `SCHEDULED_REPORTS_RUNNER_SECRET` | Bearer del cron job hacia esta fn. Random 32B. |
| `SCHEDULED_REPORTS_LAMBDA_TOKEN` | Header `X-Runner-Token` que el runner manda a las Lambdas AWS. |
| `SCHEDULED_REPORTS_LAMBDA_URL_QA` / `_PROD` | URL de la Lambda CSV generator (VPC). |
| `SCHEDULED_REPORTS_SENDER_URL_QA` / `_PROD` | URL de la Lambda sender (SES). |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` | Credenciales AWS para firmar los requests con `aws4fetch`. |

## Source

[`supabase/functions/scheduled-reports-runner/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/scheduled-reports-runner/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/scheduled-reports-runner \
  -H "Authorization: Bearer <SCHEDULED_REPORTS_RUNNER_SECRET>" \
  -H "Content-Type: application/json" \
  -d '{"schedule_id":"<uuid>"}'
```

## Notas

- **`aws4fetch@1.0.20`**: libreria Deno-compatible para firmar AWS SigV4 sin necesidad de AWS SDK. Solo requiere las 4 variables AWS estándar.
- **Por qué dos Lambdas en vez de una**: la primera (VPC) necesita acceso a la base de datos legacy en la VPC privada para generar los CSVs; la segunda (sin VPC) solo necesita SES para enviar, y mantenerla fuera de la VPC reduce superficie de red y costos.
- **El sender recibe `s3_keys` (no los CSVs)**: la segunda Lambda genera presigned URLs de S3 al vuelo y adjunta por SES. La fila no transita por la edge function — son referencias.
- **`failed: []` en el audit**: la Lambda sender puede reportar fallos parciales (algunos adjuntos se enviaron, otros no). El runner los refleja en metadata pero considera la operación completa (status 200) si la Lambda devolvió success.
- **No es idempotente sobre `last_sent_at`**: si la Lambda falla entre el paso 1 y el 2, `last_sent_at` no se actualiza — el próximo cron intentará de nuevo desde cero. Esto es a propósito para evitar "saltar" un envío si una Lambda se cae a mitad de proceso.
