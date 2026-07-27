---
sidebar_position: 3
title: Configuración de entorno
---

# Variables de entorno

Configuración consumida por `src/config/env.ts`. Se leen de `.env` (default/prod-like), `.env.qa` o `.env.prod` según el modo con el que Vite arranque (`--mode qa` / `--mode prod`), o de `.env.local` para overrides locales. Ver plantillas `.env.example`, `.env.qa.example`, `.env.prod.example` — los archivos reales (`.env`, `.env.qa`, `.env.prod`, `.env.local`) están gitignored.

## Variables disponibles

| Variable | Tipo | Default | Descripción |
|----------|------|---------|-------------|
| `VITE_MOCK_AUTH` | `'true' \| 'false'` | `'true'` | Si es `true` (o si falta) usa el adapter `mockAuthAdapter` (sin Supabase). Poner `false` para Supabase Auth real. |
| `VITE_SUPABASE_URL` | string | _ninguno_ | URL del proyecto Supabase (`https://<ref>.supabase.co`). Mismo proyecto para QA y Prod. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | string | _ninguno_ | Publishable/Anon key del proyecto. Se acepta también `VITE_SUPABASE_ANON_KEY` como fallback legacy (`src/config/env.ts`). |
| `VITE_ENVIRONMENT` | `'qa' \| 'prod'` | `'qa'` | Entorno lógico de la build. Ver [Arquitectura · Environment split](../architecture/overview.md) para el detalle completo — en resumen: define el header `x-environment` enviado en cada llamada a edge functions y filtra toda lectura Supabase con `.eq('environment', ...)`. Valor inválido o ausente cae a `'qa'` con warning en consola. |
| `VITE_OCR_API_URL` | string | _ninguno (warning si falta)_ | URL del microservicio OCR (Render en QA/Prod, `localhost` en dev). Debe incluir el path `/ocr`. |
| `VITE_TURNSTILE_SITEKEY` | string | _ninguno (warning si falta)_ | Sitekey público de Cloudflare Turnstile (captcha). Requerido cuando `VITE_MOCK_AUTH=false`; el secret correspondiente vive en Supabase Auth, no en el frontend. Cloudflare provee sitekeys de test: `1x000...AA` siempre pasa, `2x000...AB` siempre falla. |
| `VITE_APP_VERSION` | string | `package.json#version` | **No configurable por el usuario** — inyectada en build time por `vite.config.ts` (lee `package.json` y la define como constante), no se setea a mano en ningún `.env*`. Se muestra en el footer del sidebar de la app. |

## Ejemplo `.env.local` para desarrollo mock

```bash
VITE_MOCK_AUTH=true
```

En este modo no se requiere ninguna otra variable — `required()` solo emite un warning en consola si faltan, no falla el build.

## Ejemplo `.env.local` apuntando a Supabase real

```bash
VITE_MOCK_AUTH=false
VITE_SUPABASE_URL=https://abcdefg.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJhbGciOi...
VITE_ENVIRONMENT=qa
VITE_OCR_API_URL=http://localhost:3000/ocr
VITE_TURNSTILE_SITEKEY=0x4AAAAAAD15i5BLl8Jw6pWk
```

## Lectura de variables

Las variables se leen y validan en [`src/config/env.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/config/env.ts):

```ts
export const env: AppEnv = {
  MOCK_AUTH: (import.meta.env.VITE_MOCK_AUTH ?? "true") === "true",
  SUPABASE_URL: required("VITE_SUPABASE_URL", import.meta.env.VITE_SUPABASE_URL),
  SUPABASE_ANON_KEY: required(
    "VITE_SUPABASE_PUBLISHABLE_KEY",
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
  ),
  ENVIRONMENT: parseEnvironment(import.meta.env.VITE_ENVIRONMENT), // default 'qa'
  OCR_API_URL: required("VITE_OCR_API_URL", import.meta.env.VITE_OCR_API_URL),
  TURNSTILE_SITEKEY: required("VITE_TURNSTILE_SITEKEY", import.meta.env.VITE_TURNSTILE_SITEKEY),
  APP_VERSION: import.meta.env.VITE_APP_VERSION,
};
```

Si una variable requerida falta, `required()` muestra una advertencia en consola en lugar de fallar — útil en mock mode, pero significa que un typo en el nombre de la variable falla silenciosamente en runtime (revisa la consola del navegador).

## Secrets de edge functions

Estas viven en Supabase, **no** en `.env.local` ni en ningún `.env*` del frontend. Siguen un patrón de **pares** `_QA` / `_PROD` por upstream — ver la tabla completa en [Despliegue de Edge Functions](../deployment/edge-functions.md).

Configurar (ejemplo parcial):

```bash
supabase secrets set VIPPO_API_KEY=<key>
supabase secrets set VIPPO_CATALOGS_URL_QA=<url-qa> VIPPO_CATALOGS_URL_PROD=<url-prod>
```

## Siguiente paso

→ [Primer arranque](./first-run.md)
