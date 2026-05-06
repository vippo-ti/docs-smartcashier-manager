---
sidebar_position: 3
title: Configuración de entorno
---

# Variables de entorno

Configuración consumida por `src/config/env.ts`.

## Variables disponibles

| Variable | Tipo | Default | Descripción |
|----------|------|---------|-------------|
| `VITE_MOCK_AUTH` | `'true' \| 'false'` | `'true'` | Si es `true` usa el adapter `mockAuthAdapter` (sin Supabase). |
| `VITE_SUPABASE_URL` | string | _ninguno_ | URL del proyecto Supabase (`https://<ref>.supabase.co`). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | string | _ninguno_ | Publishable/Anon key del proyecto. Se acepta también `VITE_SUPABASE_ANON_KEY` por compatibilidad. |

## Ejemplo `.env.local` para desarrollo mock

```bash
VITE_MOCK_AUTH=true
```

## Ejemplo `.env.local` apuntando a Supabase real

```bash
VITE_MOCK_AUTH=false
VITE_SUPABASE_URL=https://abcdefg.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOi...
```

## Lectura de variables

Las variables se leen y validan en [`src/config/env.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/config/env.ts):

```ts
export const env: AppEnv = {
  MOCK_AUTH: (import.meta.env.VITE_MOCK_AUTH ?? 'true') === 'true',
  SUPABASE_URL: required('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL),
  SUPABASE_ANON_KEY: required(
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  ),
}
```

Si una variable faltante se requiere, `required()` muestra una advertencia en consola en lugar de fallar — útil en mock mode.

## Secrets de edge functions

Estas viven en Supabase, **no** en `.env.local`:

| Secret | Descripción |
|--------|-------------|
| `SUPABASE_URL` | Auto-provisionado |
| `SUPABASE_ANON_KEY` | Auto-provisionado |
| `SUPABASE_SERVICE_ROLE_KEY` | Auto-provisionado |
| `VIPPO_API_BASE_URL` | URL base de API ViPPO (e.g. `https://api.vippo.example`) |
| `VIPPO_API_KEY` | API key para header `x-api-key` |

Configurar con:

```bash
supabase secrets set VIPPO_API_BASE_URL=https://api.vippo.example
supabase secrets set VIPPO_API_KEY=<key>
```

## Siguiente paso

→ [Primer arranque](./first-run.md)
