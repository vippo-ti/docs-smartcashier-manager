---
sidebar_position: 1
title: Despliegue del frontend
---

# Despliegue del frontend

La SPA es estática (HTML + JS + CSS) generada por Vite. Compatible con cualquier hosting estático: Vercel, Netlify, Cloudflare Pages, GitHub Pages, S3 + CloudFront, etc.

## Build de producción

```bash
npm run build
```

Genera `dist/` con assets optimizados:

```
dist/
├── index.html
├── assets/
│   ├── index-<hash>.js
│   ├── index-<hash>.css
│   └── ...
└── favicon.svg
```

Verifica con:

```bash
npm run preview
# abre http://localhost:4173
```

## Variables de entorno en build

⚠️ Las vars `VITE_*` se inlinean en el bundle al build time. Asegúrate de definirlas en tu plataforma de hosting:

| Var | Valor producción |
|-----|------------------|
| `VITE_MOCK_AUTH` | `false` |
| `VITE_SUPABASE_URL` | URL del proyecto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key |

## Vercel

```bash
# vercel.json (opcional)
{
  "rewrites": [{ "source": "/(.*)", "destination": "/" }]
}
```

Vercel detecta Vite automáticamente. Configura las env vars en Project Settings → Environment Variables.

```bash
vercel --prod
```

## Netlify

```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

## Cloudflare Pages

- Build command: `npm run build`
- Output directory: `dist`
- Spa redirect: `_redirects` con `/* /index.html 200`.

## GitHub Pages

```bash
npm install -D gh-pages
```

```json
// package.json
"scripts": {
  "deploy": "gh-pages -d dist"
}
```

```bash
npm run build && npm run deploy
```

⚠️ Si está bajo subdirectorio (`<user>.github.io/<repo>`), configura `base` en `vite.config.ts`:

```ts
export default defineConfig({
  base: '/vippo-smart-cashier-manager/',
})
```

## SPA fallback

React Router 7 usa `BrowserRouter` (history API). El servidor debe servir `index.html` para cualquier ruta no encontrada. Asegúrate de configurar este fallback en tu plataforma.

## Headers recomendados

| Header | Valor | Para qué |
|--------|-------|----------|
| `Cache-Control` para `assets/*` | `public, max-age=31536000, immutable` | Hashes en filename |
| `Cache-Control` para `index.html` | `no-cache` | Entry point siempre fresco |
| `Content-Security-Policy` | Restrictivo | XSS protection |

Ejemplo CSP mínimo:

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline' fonts.googleapis.com;
font-src 'self' fonts.gstatic.com;
connect-src 'self' https://*.supabase.co;
```

## Lecturas relacionadas

- [Migrations Supabase](./supabase-migrations.md)
- [Edge Functions](./edge-functions.md)
