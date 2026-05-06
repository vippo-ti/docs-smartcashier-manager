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

```bash
npm install
```

Esto instala todo lo definido en `package.json`:

- React 19, React Router 7, Tanstack Query 5, Jotai 2.
- `@supabase/supabase-js` para auth y consultas.
- `react-hook-form` + `zod` + `@hookform/resolvers` para formularios validados.
- `sonner` para toasts.
- Vite 8 + Tailwind 3 + TypeScript 6.

## 3. Variables de entorno

Crea un `.env.local` en la raíz del proyecto:

```bash
# Habilita auth mock (no requiere Supabase)
VITE_MOCK_AUTH=true

# Si VITE_MOCK_AUTH=false, configurar credenciales de Supabase:
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<anon-or-publishable-key>
```

> Detalle de cada variable: [Configuración de entorno](./env-setup.md).

## 4. Aplicar migrations Supabase

Si usas Supabase real (no mock), aplica las migrations en orden:

```bash
supabase link --project-ref <ref>
supabase db push
```

Esto crea las tablas `profiles`, `licenses`, `license_requests`, `audit_log`, `license_request_drafts`, sus índices, RLS policies y triggers. Ver [Migrations](../deployment/supabase-migrations.md).

## 5. Desplegar edge functions

```bash
supabase functions deploy license-register-activate
supabase functions deploy license-suspend
supabase functions deploy license-add-boxes
supabase functions deploy user-update
```

Y configurar secrets:

```bash
supabase secrets set VIPPO_API_BASE_URL=https://api.vippo.example
supabase secrets set VIPPO_API_KEY=<api-key>
```

## 6. Levantar el dev server

```bash
npm run dev
```

Abrir [http://localhost:5173](http://localhost:5173).

## Siguiente paso

→ [Configuración de entorno](./env-setup.md)
