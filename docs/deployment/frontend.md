---
sidebar_position: 1
title: Despliegue del frontend
---

# Despliegue del frontend

La SPA (Vite + React) se despliega en **Cloudflare**, de forma asimétrica según el entorno — no es hosting estático genérico:

- **QA** → Cloudflare **Worker** (`vippo-smart-cashier-manager-qa`), vía `wrangler deploy --env qa`.
- **Producción** → Cloudflare **Pages** (`vippo-smart-cashier-manager`), vía `wrangler pages deploy`.

No existe un script `deploy` a secas ni un `wrangler deploy` sin flags: elegir el entorno es obligatorio. `wrangler.jsonc` únicamente declara el entorno `qa` y deliberadamente no tiene un bloque `assets` de nivel superior — así un `wrangler deploy` sin `--env` falla en vez de mandar QA por accidente a producción.

## Scripts de build y deploy

```bash
pnpm build            # tsc -b && vite build (modo default, usa .env)
pnpm build:qa         # tsc -b && vite build --mode qa (carga .env.qa)
pnpm build:prod       # tsc -b && vite build --mode prod (carga .env.prod)
pnpm preview          # sirve dist/ localmente para verificar el build
pnpm cf:dev           # wrangler dev — corre el Worker contra el dist local
pnpm deploy:qa        # build:qa && wrangler deploy --env qa
pnpm deploy:prod      # build:prod && wrangler pages deploy dist/ --project-name vippo-smart-cashier-manager --branch production
```

## Deploy a QA (Cloudflare Worker)

```bash
pnpm deploy:qa
```

Esto: 1) corre `vite build --mode qa` (carga `.env.qa`, bakea `VITE_ENVIRONMENT=qa` en el bundle), 2) corre `wrangler deploy --env qa`, publicando en el Worker `vippo-smart-cashier-manager-qa`.

URL por defecto: `https://vippo-smart-cashier-manager-qa.<account>.workers.dev`, o el custom domain configurado en Cloudflare (Workers & Pages → el Worker → Settings → Triggers → Custom Domains).

## Deploy a Producción (Cloudflare Pages)

```bash
pnpm deploy:prod
```

Esto: 1) corre `vite build --mode prod` (carga `.env.prod`, bakea `VITE_ENVIRONMENT=prod`), 2) corre `wrangler pages deploy dist/ --project-name vippo-smart-cashier-manager --branch production`, creando/actualizando el proyecto de Cloudflare Pages.

URL por defecto: `https://vippo-smart-cashier-manager.pages.dev`, o el custom domain de Pages configurado en Cloudflare.

## Variables de entorno en build

⚠️ Las vars `VITE_*` se inlinean en el bundle al build time — no son configurables después del deploy. Cada entorno lee su propio archivo (`.env.qa` / `.env.prod`, gitignored):

| Var | QA | Prod |
|-----|----|------|
| `VITE_MOCK_AUTH` | `false` | `false` |
| `VITE_ENVIRONMENT` | `qa` | `prod` |
| `VITE_SUPABASE_URL` | mismo proyecto Supabase | mismo proyecto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | mismo | mismo |
| `VITE_OCR_API_URL` | URL del servicio OCR (Render) | URL del servicio OCR (Render) |
| `VITE_TURNSTILE_SITEKEY` | sitekey Turnstile | sitekey Turnstile |

Ver detalle de cada variable en [Configuración de entorno](../getting-started/env-setup.md). Supabase URL + publishable key quedan horneados en el bundle — rotar la publishable key requiere redeploy de **ambos** entornos.

## SPA fallback

React Router 7 usa `BrowserRouter` (history API). El fallback a `index.html` para rutas no encontradas se resuelve vía `public/_redirects`:

```
/* /index.html 200
```

Este archivo se copia a `dist/_redirects` en el build y Cloudflare (tanto Worker con assets como Pages) lo respeta automáticamente.

## Verificar el build localmente

```bash
pnpm build:qa   # o build:prod
pnpm preview
# abre http://localhost:4173
```

`pnpm cf:dev` (wrangler dev) es la forma más fiel de probar el comportamiento real del Worker antes de deployar, ya que corre contra el runtime de Cloudflare en vez del servidor de preview de Vite.

## Rollback

```bash
wrangler rollback --env qa
```

Para Pages, usa el dashboard de Cloudflare (Workers & Pages → el proyecto → Deployments → "Rollback to this deployment") o vuelve a correr `pnpm deploy:prod` desde un commit anterior.

## Lecturas relacionadas

- [Migrations Supabase](./supabase-migrations.md)
- [Edge Functions](./edge-functions.md)
- [Configuración de entorno](../getting-started/env-setup.md)
