---
sidebar_position: 3
title: Despliegue Edge Functions
---

# Despliegue de Edge Functions

`supabase/functions/` contiene **36 edge functions** (Deno) además de `_shared/`. Cada una expone un endpoint en `https://<ref>.supabase.co/functions/v1/<name>` y se despliega **independientemente** — no hay un paso de "build" conjunto:

```bash
supabase functions deploy <name>
```

## Batch-deploy helper (gap conocido)

`scripts/deploy-edge-functions.sh` existe como atajo para desplegar varias funciones de una vez, y sin argumentos itera su array `ALL_FUNCTIONS`. **Ese array no incluye todas las funciones que existen en disco** — a la fecha le faltan al menos: `bank-dispatch`, `banks-list`, `cashdesk-release`, `check-phone-vippo`, `clean-phone-vippo`, `daily-summary`, `license-resend-credentials`, `merchant-data-update`, `notify-broadcast`, `ocr-collect`, `qa-deployment-lifecycle`. No lo trates como "deploya todo" — verifica `ALL_FUNCTIONS` contra `ls supabase/functions/` antes de asumir cobertura completa, o pasa nombres explícitos:

```bash
./scripts/deploy-edge-functions.sh                          # todo lo listado en ALL_FUNCTIONS (incompleto)
./scripts/deploy-edge-functions.sh license-register-activate # solo esta
```

Funciones cron-triggered (auth por secret Bearer en vez de JWT de usuario) necesitan `--no-verify-jwt`; el script las maneja vía su mapa `FUNCTION_FLAGS` (hoy solo `scheduled-reports-runner`).

## Secrets de upstream ViPPO — patrón de pares `_QA` / `_PROD`

Cada URL de lambda AWS ViPPO es un **par** de secrets Supabase — variantes `_QA` y `_PROD`. Ambas deben existir; si falta una, `envSecret()` falla fuerte en el momento del request (no en deploy time):

| Edge function | Secret pair (cada uno ×2: `_QA` + `_PROD`) |
| --- | --- |
| `catalogs` | `VIPPO_CATALOGS_URL` |
| `branches-list` | `VIPPO_BRANCHES_LIST_URL` |
| `branch-dispatch` | `VIPPO_BRANCH_MUTATION_URL` |
| `cashdesks-list` | `VIPPO_CASHDESKS_LIST_URL` |
| `cashdesk-dispatch`, `cashdesk-release` | `VIPPO_CASHDESK_MUTATION_URL` |
| `cashiers-list` | `VIPPO_CASHIERS_LIST_URL` |
| `cashier-dispatch` | `VIPPO_CASHIER_MUTATION_URL` |
| `banks-list` | `VIPPO_BANKS_LIST_URL` |
| `bank-dispatch` | `VIPPO_BANKS_MUTATION_URL` |
| `check-phone-vippo` | `VIPPO_CHECK_PHONE_URL` |
| `clean-phone-vippo` | `VIPPO_CLEAN_PHONE_URL` |
| `license-set-status` | `VIPPO_LICENSE_STATUS_URL` |
| `license-update-config` | `VIPPO_LICENSE_CONFIG_URL` |
| `license-update-bank`, `license-update-api`, `license-reset-admin-pwd`, `merchant-data-update` | `VIPPO_LICENSE_UPDATE_URL` |
| `license-extras` | `VIPPO_LICENSE_EXTRAS_URL` |
| `reports` | `VIPPO_REPORTS_URL` |
| `license-suspend` | `VIPPO_LICENSE_SUSPEND_URL` |
| `license-register-activate` | `VIPPO_LICENSE_AGREGAR_URL` + `VIPPO_LICENSE_CREATE_URL` + `SMARTCASHIER_URL` (login URL del merchant, embebida en el email) |
| `license-add-boxes` | `VIPPO_LICENSE_AGREGAR_URL` |
| `license-resend-credentials` | `SMARTCASHIER_URL` |
| `licenses-sync` | `VIPPO_LICENSES_LIST_URL` |

Esta tabla se verificó directamente contra `supabase/functions/*/index.ts` (`grep envSecret`), no copiada ciegamente de `CLAUDE.md` — las filas de `banks-list`, `bank-dispatch`, `check-phone-vippo`, `clean-phone-vippo`, `cashdesk-release`, `merchant-data-update` y `license-resend-credentials` estaban ausentes o incompletas en la tabla de `CLAUDE.md` al momento de escribir esto, y se agregaron aquí tras cruzar contra el código fuente.

Auth compartida (single secret, no pair): `VIPPO_API_KEY` (header `x-api-key`).

## Secrets de email / frontend URL (también pares `_QA` + `_PROD`)

`APP_BASE_URL_QA` / `APP_BASE_URL_PROD` — consumidos por `appBaseUrl(env)` en `_shared/email.ts` para armar links de activación / reset / magic-link / notificaciones (usado por ejemplo en `user-update`). `APP_SUPPORT_EMAIL`, `APP_SUPPORT_NAME`, `EMAIL_LOGO_URL` son de marca, sin split por entorno.

## Otros secrets fuera del patrón de pares

Algunas funciones más nuevas tienen su propio esquema de secrets, distinto del patrón `VIPPO_*_URL_QA/_PROD` de arriba — verifica el código de cada una antes de asumir el patrón general:

- `scheduled-reports` / `scheduled-reports-runner` — `SCHEDULED_REPORTS_RUNNER_SECRET`, `SCHEDULED_REPORTS_LAMBDA_TOKEN`, `SCHEDULED_REPORTS_LAMBDA_URL_QA`/`_PROD`, `SCHEDULED_REPORTS_SENDER_URL_QA`/`_PROD`, más credenciales AWS (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`) para el envío vía SES.
- `daily-summary` — `DAILY_SUMMARY_SECRET` (auth del cron, sin variantes de entorno).

Auto-provisionados por la plataforma (no se setean a mano): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Configurar secrets

```bash
supabase secrets set VIPPO_API_KEY=<key>
supabase secrets set \
  VIPPO_CATALOGS_URL_QA=<url> VIPPO_CATALOGS_URL_PROD=<url> \
  VIPPO_BRANCHES_LIST_URL_QA=<url> VIPPO_BRANCHES_LIST_URL_PROD=<url>
  # ... resto de pares, ver tabla arriba
```

Verificar:

```bash
supabase secrets list
```

## Re-deploy tras cambios

```bash
supabase functions deploy <name>
```

Sin downtime — el deploy es atómico por función.

## Logs en producción

```bash
supabase functions logs <name> --tail
```

O desde Studio → Edge Functions → seleccionar función → Logs.

## Test antes de deploy

### Local con `supabase functions serve`

```bash
supabase functions serve <name> --env-file .env.local
```

Edge function corre en `http://localhost:54321/functions/v1/<name>`. `.env.local` para edge functions es un archivo aparte del `.env.local` del frontend — debe contener las claves auto-provisionadas más los secrets `VIPPO_*` que la función necesite.

### Curl manual

```bash
curl -X POST http://localhost:54321/functions/v1/license-suspend \
  -H "Authorization: Bearer <test-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"license_id":"<uuid>","reason":"test"}'
```

El header `x-environment: qa|prod` es obligatorio en producción real — sin él, la función retorna 400. El frontend lo agrega automáticamente vía `invokeEdge()` (`src/lib/supabase.ts`).

## CORS

Las edge functions usan `_shared/cors.ts`, invocado al inicio de cada handler vía `handleCors(req)`.

## Troubleshooting

### Deploy falla

- Verifica que `supabase` CLI esté autenticada: `supabase login`.
- Verifica que la función compile localmente: `deno check supabase/functions/<name>/index.ts`.

### Función responde 500 en producción

- Revisa logs: `supabase functions logs <name> --tail`.
- Verifica secrets: `supabase secrets list` — recuerda que faltar solo el `_QA` o solo el `_PROD` de un par es suficiente para romper un entorno mientras el otro sigue sano.
- Test con curl directo (no desde la app) para aislar.

### Función responde 400 "missing x-environment"

- El caller no está pasando el header. Si es un curl manual, agrégalo. Si es el frontend, confirma que la build tenga `VITE_ENVIRONMENT` seteado y que pase por `invokeEdge()`.

### CORS error en frontend

- Verifica que `handleCors(req)` esté llamado al inicio del handler.

## Lecturas relacionadas

- [Arquitectura · Environment split](../architecture/overview.md)
- [Migrations Supabase](./supabase-migrations.md)
- [Despliegue del frontend](./frontend.md)
