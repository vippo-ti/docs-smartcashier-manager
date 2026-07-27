---
sidebar_position: 2
title: Instalación
---

# Instalación

## 1. Clonar el repo

```bash
git clone <repo-url> vippo-smart-cashier-manager
cd vippo-smart-cashier-manager
```

## 2. Instalar dependencias

Package manager es **pnpm** (Node manejado con fnm). No uses `npm`.

```bash
pnpm install
```

Esto instala todo lo definido en `package.json`:

- React 19, React Router 7, Tanstack Query 5, Jotai 2.
- `@supabase/supabase-js` para auth y consultas.
- `react-hook-form` + `zod` + `@hookform/resolvers` para formularios validados.
- `sonner` para toasts.
- Vite 8 + Tailwind 4 + TypeScript 6.

## 3. Variables de entorno

Crea un `.env.local` en la raíz del proyecto:

```bash
# Habilita auth mock (no requiere Supabase) — default true si se omite
VITE_MOCK_AUTH=true

# Si VITE_MOCK_AUTH=false, configurar credenciales de Supabase y demás:
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon-or-publishable-key>
VITE_ENVIRONMENT=qa
VITE_OCR_API_URL=http://localhost:3000/ocr
VITE_TURNSTILE_SITEKEY=<turnstile-sitekey>
```

> Detalle de cada variable: [Configuración de entorno](./env-setup.md).

## 4. Aplicar migrations Supabase

Si usas Supabase real (no mock), aplica las migrations en orden:

```bash
supabase link --project-ref <ref>
supabase db push
```

Esto crea (entre otras) las tablas `profiles`, `licenses`, `license_requests`, `audit_log`, `license_request_drafts`, sus índices, RLS policies y triggers, hasta la migration `049` a la fecha. Ver [Migrations](../deployment/supabase-migrations.md).

## 5. Desplegar edge functions

Cada edge function se despliega independientemente:

```bash
supabase functions deploy license-register-activate
```

O usa el script de batch-deploy (ver gap conocido en [Despliegue de Edge Functions](../deployment/edge-functions.md)):

```bash
./scripts/deploy-edge-functions.sh
```

Y configurar los secrets — cada upstream de la API ViPPO es un **par** `_QA` / `_PROD` (ver tabla completa en [Despliegue de Edge Functions](../deployment/edge-functions.md)):

```bash
supabase secrets set VIPPO_API_KEY=<api-key>
supabase secrets set VIPPO_CATALOGS_URL_QA=<url> VIPPO_CATALOGS_URL_PROD=<url>
# ... resto de pares VIPPO_*_URL_QA / _PROD
```

## 6. Levantar el dev server

```bash
pnpm dev
```

Este es el script `dev` (`vite --mode qa`) — carga por defecto el modo QA. Para apuntar a modo prod local usa `pnpm dev:prod`.

Abrir [http://localhost:5173](http://localhost:5173).

## Siguiente paso

→ [Configuración de entorno](./env-setup.md)
