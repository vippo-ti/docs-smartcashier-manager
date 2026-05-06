---
sidebar_position: 2
title: Stack tecnológico
---

# Stack tecnológico

## Dependencias runtime

| Paquete | Versión | Por qué |
|---------|---------|---------|
| `react` / `react-dom` | ^19.2 | UI declarativa. React 19 trae Server Components y mejoras de hooks (no usados aquí, SPA pura). |
| `react-router-dom` | ^7.15 | `createBrowserRouter` con loaders y guards. Las rutas viven en `src/router/index.tsx`. |
| `@tanstack/react-query` | ^5.100 | Caché de consultas Supabase con `staleTime: 0`. Mutations + invalidaciones manuales. |
| `jotai` | ^2.20 | Atoms primitivos para form scratch persistente en sessionStorage. Más simple que Redux para este scope. |
| `@supabase/supabase-js` | ^2.105 | Cliente de Supabase Auth, Postgres y Functions. |
| `react-hook-form` | ^7.75 | Forms performantes. Validación delegada a Zod via `@hookform/resolvers`. |
| `zod` | ^4.4 | Schemas de validación + `z.infer<>` para tipos. |
| `@hookform/resolvers` | ^5.2 | Bridge Zod ↔ React Hook Form. |
| `sonner` | ^2.0 | Toaster posicionado arriba-derecha, richColors. |
| `axios` | ^1.16 | Solo presente como dep transitiva / fallback. La app usa `fetch` y `supabase.functions.invoke`. |

## Build / dev

| Paquete | Versión | Para qué |
|---------|---------|----------|
| `vite` | ^8.0 | Dev server y build. |
| `@vitejs/plugin-react` | ^6.0 | JSX + Fast Refresh. |
| `typescript` | ~6.0 | Tipado estricto. |
| `tailwindcss` | ^3.4 | Utility-first. Tokens custom en `tailwind.config.js`. |
| `postcss` + `autoprefixer` | — | Pipeline CSS. |
| `eslint` + `typescript-eslint` | — | Lint. |

## Backend

| Tecnología | Para qué |
|-----------|----------|
| Supabase Postgres 15 | DB con extensiones (`pgcrypto` para `gen_random_uuid()`). |
| Supabase Auth (GoTrue) | Email + password. Trigger `on_auth_user_created` sincroniza `auth.users` ↔ `profiles`. |
| Supabase Edge Functions | Deno runtime. 4 funciones (ver [Edge Functions](../edge-functions/overview.md)). |
| Supabase Realtime | Activado en `license_request_drafts` para sync cross-tab. |
| API ViPPO externa | Registro / activación / suspensión / escalado de comercios. |

## Convenciones

- **Naming en DB**: inglés. Tablas, columnas, valores de check, policies, comments — todo en inglés. UI labels en español.
- **Skeleton loaders**: nunca spinners de pantalla completa. Solo `Button` admite spinner inline.
- **Auth callback**: nunca esperar otra llamada Supabase dentro de `onAuthStateChange` — riesgo de deadlock. Usar `setTimeout(() => ..., 0)` para diferir.
- **Migrations**: numeradas `NNN_descripcion.sql`. Nunca editar una migration ya aplicada en producción.
- **Edge function helpers**: todos en `supabase/functions/_shared/` (auth, audit, cors, supabase client).
