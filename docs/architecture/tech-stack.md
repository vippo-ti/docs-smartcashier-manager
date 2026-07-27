---
sidebar_position: 2
title: Stack tecnológico
---

# Stack tecnológico

## Dependencias runtime

| Paquete | Versión | Por qué |
|---------|---------|---------|
| `react` / `react-dom` | ^19.2.7 | UI declarativa. React 19 trae Server Components y mejoras de hooks (no usados aquí, SPA pura). |
| `react-router-dom` | ^7.18.1 | `createBrowserRouter` con loaders y guards. Las rutas viven en `src/router/index.tsx`. |
| `@tanstack/react-query` | ^5.101.2 | Caché de consultas Supabase. Default `staleTime: 30s`; algunos hooks lo bajan a `0` para datos casi en tiempo real (ver [Gestión de estado](./state-management.md)). |
| `jotai` | ^2.20.1 | Atoms primitivos para form scratch persistente en sessionStorage. Más simple que Redux para este scope. |
| `jotai-family` | ^1.0.2 | `atomFamily` para atoms parametrizados por id (notas de review/approve por request). |
| `@supabase/supabase-js` | ^2.110.1 | Cliente de Supabase Auth, Postgres y Functions. |
| `react-hook-form` | ^7.81.0 | Forms performantes, no controlados. Validación delegada a Zod vía `@hookform/resolvers`. |
| `@hookform/resolvers` | ^5.4.0 | Bridge Zod ↔ React Hook Form. |
| `zod` | ^4.4.3 | Schemas de validación + `z.infer<>` para tipos (`src/lib/validation.ts`). |
| `@react-pdf/renderer` | ^4.5.1 | Genera el PDF del reporte de la Matriz de pruebas QA. Import perezoso (`src/components/qa/qaReport.tsx`) para no engordar el chunk principal. |
| `@dnd-kit/core` / `@dnd-kit/sortable` / `@dnd-kit/utilities` | ^6.3.1 / ^10.0.0 / ^3.2.2 | Drag-and-drop del tablero kanban (`src/components/reui/kanban.tsx`). |
| `axios` | ^1.18.1 | Cliente HTTP usado puntualmente fuera de Supabase (p.ej. llamadas al microservicio OCR). La mayoría de la app usa `fetch` y `supabase.functions.invoke` / `invokeEdge`. |
| `sonner` | ^2.0.7 | Toaster posicionado arriba-derecha, richColors. Montado una vez en `App.tsx`. |
| `lucide-react` | ^1.24.0 | Set de íconos usado en toda la UI. |
| `class-variance-authority` | ^0.7.1 | Variantes de componentes estilo shadcn (`cva(...)` en `src/components/ui/*`). |
| `tailwind-merge` | ^3.6.0 | Combina clases Tailwind sin colisiones en el helper `cn()` (`src/lib/utils.ts`). |
| `clsx` | ^2.1.1 | Composición condicional de clases, usado junto con `tailwind-merge` en `cn()`. |
| `@base-ui/react` | ^1.6.0 | Primitivas sin estilos (dialog, sheet, sidebar, tooltip) detrás de los componentes `ui/*` y `reui/*`. Es la librería de primitivas principal — no Radix. |
| `@radix-ui/react-separator` | ^1.1.11 | Única primitiva Radix en uso (`ui/separator.tsx`); el resto de los componentes shadcn-style están construidos sobre Base UI. |
| `react-dropzone` | ^15.0.0 | Drop zone de archivos (subida de evidencia QA / OCR test). |
| `@fontsource-variable/geist` | ^5.2.9 | Fuente variable Geist self-hosted. |

## Build / dev

| Paquete | Versión | Para qué |
|---------|---------|----------|
| `vite` | ^8.1.3 | Dev server y build. |
| `@vitejs/plugin-react` | ^6.0.3 | JSX + Fast Refresh. |
| `@cloudflare/vite-plugin` | ^1.43.1 | Integración con el runtime de Cloudflare Workers (`pnpm cf:dev`, deploy de `dist/` vía `wrangler`). |
| `typescript` | ~6.0.3 | Tipado estricto. Project references — `tsc -b` es la fuente de verdad, no `tsc --noEmit` archivo por archivo. |
| `tailwindcss` | ^4.3.2 | **Tailwind v4**, no v3. |
| `@tailwindcss/vite` | ^4.3.2 | Plugin de Vite de Tailwind v4 (`vite.config.ts` → `plugins: [react(), tailwindcss()]`) — reemplaza el pipeline PostCSS-only de v3. |
| `@tailwindcss/postcss` | ^4.3.2 | Plugin PostCSS de Tailwind v4 (`postcss.config.js`), usado en paralelo al plugin de Vite. |
| `postcss` + `autoprefixer` | ^8.5.16 / ^10.5.2 | Pipeline CSS complementario. |
| `eslint` + `typescript-eslint` | ^10.6.0 / ^8.63.0 | Lint. |
| `wrangler` | ^4.107.1 | CLI de Cloudflare — build/deploy de Workers y Pages. |

### Tailwind v3 → v4: qué cambió

La documentación anterior describía un setup Tailwind v3 clásico (`tailwind.config.js` + plugin PostCSS puro). Eso ya no es así:

- **No hay `tailwind.config.js`**. Tailwind v4 configura tokens/tema vía CSS (`@theme` en el entrypoint CSS), no JS.
- El proyecto usa **ambos** integraciones de Tailwind v4: `@tailwindcss/vite` (plugin nativo de Vite, más rápido, declarado en `vite.config.ts`) y `@tailwindcss/postcss` (vía `postcss.config.js`), no el modelo v3 de "un solo plugin PostCSS".
- Utility classes y comportamiento de breakpoints se mantienen mayormente compatibles, pero cualquier plugin/config de v3 (`theme.extend` en JS, `tailwind.config.js` plugins de terceros) no aplica igual en v4 — revisar la guía oficial de migración antes de portar snippets viejos.

Esto es un cambio arquitectónico real, no solo un bump de versión — cualquier ejemplo de código o snippet que asuma `tailwind.config.js` está desactualizado.

## Backend

| Tecnología | Para qué |
|-----------|----------|
| Supabase Postgres | DB con extensiones (`pgcrypto` para `gen_random_uuid()`). |
| Supabase Auth (GoTrue) | Email + password, magic link, recovery, y MFA TOTP para `maintainer` (ver [Flujo de auth](./auth-flow.md)). Trigger `on_auth_user_created` sincroniza `auth.users` ↔ `profiles`. |
| Supabase Edge Functions | Deno runtime. ~37 funciones (ver [Edge Functions](../edge-functions/overview.md)). |
| Supabase Realtime | Activado en `license_request_drafts` para sync cross-tab. |
| Supabase Storage | Bucket privado `qa-evidence` (evidencia de la Matriz de pruebas QA, maintainer-only, URLs firmadas). |
| API ViPPO externa | Registro / activación / suspensión / escalado de comercios. |
| Cloudflare Turnstile | Captcha en login/signup (`VITE_TURNSTILE_SITEKEY`), validado server-side por Supabase Auth. |
| OCR microservice (Render) | Servicio externo de OCR (`VITE_OCR_API_URL`), consumido por la página pública `/ocr-test` y la edge function `ocr-collect`. |
| AWS SES | Envío de emails transaccionales (activación, reset, magic-link, notificaciones) y de reportes programados. |
| AWS S3 | Storage de los CSV generados por `scheduled-reports-runner`. |

Ver [Visión general](./overview.md) para el diagrama de integración completa y [Environment split](./environment-split.md) para el mecanismo QA/Prod.

## Convenciones

- **Naming en DB**: inglés. Tablas, columnas, valores de check, policies, comments — todo en inglés. UI labels en español.
- **Skeleton loaders**: nunca spinners de pantalla completa. Solo `Button` admite spinner inline.
- **Auth callback**: nunca esperar otra llamada Supabase dentro de `onAuthStateChange` — riesgo de deadlock. Usar `setTimeout(() => ..., 0)` para diferir.
- **Migrations**: numeradas `NNN_descripcion.sql`. Nunca editar una migration ya aplicada en producción.
- **Edge function helpers**: todos en `supabase/functions/_shared/` (auth, audit, cors, supabase client, email).
