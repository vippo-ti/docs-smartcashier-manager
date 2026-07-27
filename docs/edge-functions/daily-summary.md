---
sidebar_position: 18
title: daily-summary
---

# `daily-summary`

Genera y envía por email el **resumen diario** de actividad del sistema a todos los maintainers activos. Disparado por `pg_cron` al final del día (ver migración `034_daily_summary_schedule.sql`).

## Endpoint

```
POST /functions/v1/daily-summary
Authorization: Bearer <DAILY_SUMMARY_SECRET>
```

## Auth

- **Sin JWT de usuario**: pg_cron no puede enviar JWT. Protegido por **Bearer token** = `DAILY_SUMMARY_SECRET` (configurado con `supabase secrets set DAILY_SUMMARY_SECRET=<random>`).
- Deploy: `supabase functions deploy daily-summary --no-verify-jwt`.

## Request body

No requiere body. La función calcula la ventana del día en UTC (00:00 → 23:59:59 del día actual del cron).

## Response (200)

```ts
{
  ok: true,
  sent: number,        // cantidad de maintainers a los que se envió el email
  errors: string[]     // hasta 5 errores de envío (formato "email: mensaje")
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 401 | `Unauthorized` | Header `Authorization` ausente o no coincide con `DAILY_SUMMARY_SECRET` |
| 500 | `audit_log query failed` / `license_requests query failed` | Falla la consulta al service client |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **Auth por Bearer token**: `req.headers.get("authorization")` debe ser `Bearer <DAILY_SUMMARY_SECRET>`. Si falta o no coincide → 401.
2. **Calcula ventana del día** (`todayStart` = 00:00 local, `todayEnd` = +24h, ambos en `Date` JS).
3. **Query `audit_log`** con `gte('created_at', todayStart)` y `lt('created_at', todayEnd)`, filtrado por `action.like.license.%,action.like.request.%`.
4. **Query `license_requests`** creadas en la misma ventana.
5. **Compila `summary`** (`compileSummary`) — agrupa por environment (`qa` / `prod`) y cuenta: requests creadas (por tipo y status), licencias activadas (`license.created`), suspendidas (`license.suspended`), cambios de estado, cajas agregadas, config/bank/api toggles, reset de admin pwd, syncs y failures (acciones terminadas en `.failed`).
6. **Resuelve destinatarios** con `getActiveProfilesByRoles(['maintainer'])` y envía `sendDailySummaryEmail` a cada uno (best-effort; los fallos se acumulan pero no abortan el resto).
7. **Emite audit log** con `action='daily.summary.sent'`, `user_role='system'`, metadata con el resumen agregado.
8. Return `{ ok: true, sent, errors }`.

## Source

[`supabase/functions/daily-summary/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/daily-summary/index.ts)

## Configuración

```bash
supabase secrets set DAILY_SUMMARY_SECRET=<random-32-bytes>
supabase functions deploy daily-summary --no-verify-jwt
```

El cron job se programa con la migración `034_daily_summary_schedule.sql` (extensión `pg_cron` + `pg_net` instaladas en `033_daily_summary_cron.sql`).

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/daily-summary \
  -H "Authorization: Bearer <DAILY_SUMMARY_SECRET>"
```

## Notas

- **No usa `verifyCallerAndGetProfile`**: pg_cron no tiene JWT de usuario. La única barrera es el `DAILY_SUMMARY_SECRET` (rotarlo si se filtra).
- **Manejo de errores por destinatario**: si un email rebota, no se abortan los demás — se loguea y se acumula en `errors` (limit a 5 en audit metadata).
- El email se construye con el helper `sendDailySummaryEmail` (`_shared/email-notifications.ts`) y renderiza el resumen en formato HTML con conteos por environment.
- El script `compileSummary` actualmente mergea los contadores de `qa` + `prod` en un solo set (campo `env: "qa+prod"`). Si en el futuro se quiere un breakdown por ambiente en el email, hay que extender `DailySummaryData` con un `envBreakdown`.
