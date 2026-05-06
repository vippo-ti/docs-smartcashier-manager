---
sidebar_position: 3
title: Despliegue Edge Functions
---

# Despliegue de Edge Functions

## Funciones a desplegar

```
supabase/functions/
├── _shared/
├── license-register-activate/
├── license-suspend/
├── license-add-boxes/
└── user-update/
```

## Despliegue inicial

```bash
supabase link --project-ref <ref>

supabase functions deploy license-register-activate
supabase functions deploy license-suspend
supabase functions deploy license-add-boxes
supabase functions deploy user-update
```

Cada deploy:
1. Empaqueta el código + sus dependencias `_shared/`.
2. Sube al proyecto.
3. Activa el endpoint en `https://<ref>.supabase.co/functions/v1/<name>`.

## Configurar secrets

```bash
supabase secrets set VIPPO_API_BASE_URL=https://api.vippo.example
supabase secrets set VIPPO_API_KEY=<api-key>
```

Verificar:

```bash
supabase secrets list
```

Las variables `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` están auto-provisionadas por la plataforma.

## Re-deploy tras cambios

```bash
supabase functions deploy <name>
```

Sin downtime — el deploy es atómico.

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

Edge function corre en `http://localhost:54321/functions/v1/<name>`. Útil para iterar rápido.

`.env.local` para edge functions (separado del `.env.local` del frontend):

```
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
VIPPO_API_BASE_URL=...
VIPPO_API_KEY=...
```

### Curl manual

```bash
curl -X POST http://localhost:54321/functions/v1/license-suspend \
  -H "Authorization: Bearer <test-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"license_id":"<uuid>","reason":"test"}'
```

## CORS

Las edge functions usan `_shared/cors.ts` que permite cualquier origen. Si necesitas restringir, edita `corsHeaders`:

```ts
export const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://app.vippo.com',  // ← restrictivo
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
```

## Versionado

Supabase no versiona edge functions automáticamente. Mantén el código en git con tags si necesitas rollback:

```bash
git tag -a edge-v1.2.0 -m "Add boxes workflow"
git push --tags
```

## Monitoreo

Cada invocación queda en logs. Para alertas, conecta:
- Supabase Logs → Webhook → tu sistema (Datadog, Sentry, Slack).

## Troubleshooting

### Deploy falla

- Verifica que `supabase` CLI esté autenticada: `supabase login`.
- Verifica que la función compile localmente: `deno check supabase/functions/<name>/index.ts`.

### Función responde 500 en producción

- Revisa logs: `supabase functions logs <name> --tail`.
- Verifica secrets: `supabase secrets list`.
- Test con curl directo (no desde la app) para aislar.

### CORS error en frontend

- Verifica que `handleCors(req)` esté llamado al inicio.
- Verifica que el origin del frontend esté permitido en `corsHeaders`.

## Lecturas relacionadas

- [Edge Functions · Visión general](../edge-functions/overview.md)
- [Migrations Supabase](./supabase-migrations.md)
