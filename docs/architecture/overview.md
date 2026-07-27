---
sidebar_position: 1
title: Visión general
---

# Arquitectura · Visión general

ViPPO Smart Cashier Manager es una **SPA React** que se comunica con **Supabase** (Postgres + Auth + Edge Functions). Las edge functions, a su vez, llaman a la **API ViPPO externa** para registrar/activar/suspender licencias y agregar cajas, además de integrar varios servicios de terceros: Cloudflare Turnstile (captcha), un microservicio de OCR en Render, y AWS SES/S3 para email y reportes programados.

Un mismo proyecto Supabase sirve tanto a QA como a Producción — ver [Environment split](./environment-split.md) para el detalle del mecanismo (resumen más abajo).

## Diagrama de alto nivel

```mermaid
flowchart LR
    user[Usuario]
    spa[SPA React 19<br/>Vite + Tailwind v4]
    sb[(Supabase)]
    auth[Supabase Auth]
    pg[(Postgres + RLS)]
    fns[Edge Functions Deno ~37]
    vippo[API ViPPO externa]
    turnstile[Cloudflare Turnstile]
    ocr[OCR microservice · Render]
    ses[AWS SES]
    s3[AWS S3]

    user --> spa
    spa -->|JWT| auth
    spa -->|REST + RLS<br/>x-environment header| pg
    spa -->|invoke + x-environment| fns
    spa -->|captcha token| turnstile
    spa -->|/ocr-test| ocr
    fns -->|ocr-collect| ocr
    fns -->|service role| pg
    fns -->|x-api-key| vippo
    fns -->|emails| ses
    fns -->|scheduled-reports-runner: CSV| s3
    auth --> pg

    sb --- auth
    sb --- pg
    sb --- fns
```

## Componentes principales

### 1. Frontend (SPA)

- **Stack**: React 19, TypeScript, Vite 8, Tailwind **v4** (`@tailwindcss/vite` + `@tailwindcss/postcss`, no el setup PostCSS-only de v3), React Router 7.
- **Estado servidor**: Tanstack Query 5. Default global `staleTime: 30s` (sin refetch on window focus); un puñado de hooks del workflow de aprobación overridean a `staleTime: 0` para datos casi en tiempo real. Ver [Gestión de estado](./state-management.md).
- **Estado cliente**: Jotai 2 (+ `jotai-family`) con `atomWithStorage` (sessionStorage) para drafts y form scratch.
- **Forms**: React Hook Form + Zod.
- **Notificaciones**: Sonner.

Punto de entrada: [`src/main.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/main.tsx) → [`src/App.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/App.tsx).

Stack de providers:

```tsx
<ThemeProvider>
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster />
    </AuthProvider>
  </QueryClientProvider>
</ThemeProvider>
```

### 2. Auth

- **Adapter pattern**: [`src/services/auth.adapter.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/auth.adapter.ts) selecciona entre `mockAuthAdapter` y `supabaseAuthAdapter` según `VITE_MOCK_AUTH`.
- **Context**: `AuthProvider` se suscribe a `onAuthStateChange` y mantiene `user`, `isLoading`, `isAuthenticated`, `isInactive`, `aal`, `requiresMfaEnrollment`, `requiresMfaChallenge`.
- **Roles**: `seller`, `commercial_manager`, `operations_manager`, `maintainer` (ver [`src/types/auth.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/types/auth.ts)).
- **MFA (TOTP)**: obligatorio solo para `maintainer` (Supabase Auth AAL1/AAL2). Ver [Flujo de auth](./auth-flow.md#mfa-totp).
- **Captcha**: Cloudflare Turnstile en login/signup (`VITE_TURNSTILE_SITEKEY`), token validado server-side por Supabase Auth.

Detalle: [Flujo de auth](./auth-flow.md).

### 3. Postgres + RLS

Más de 20 tablas (crecimiento continuo — ver [Modelo de datos](../data-model/overview.md) para el listado completo y al día). Núcleo del dominio de licencias:

- `profiles` — sincronizada con `auth.users` vía trigger `handle_new_user()`.
- `licenses` — licencias activas/suspendidas, con `environment` (`qa`/`prod`). Única por `(cv_merchant, environment)`.
- `license_requests` — workflow de solicitudes (creation, suspension, add_boxes).
- `admin_change_requests` — workflow de cambios administrativos (status, config, bank, cashdesk/cashier/branch, datos de merchant).
- `audit_log` — append-only, escrito solo por edge functions.
- `license_request_drafts` — borradores con realtime cross-tab.

Más grupos de tablas por dominio: la Matriz de pruebas QA (`qa_products`, `qa_deployments`, `qa_test_executions`, etc. — deliberadamente **sin** columna `environment`, ver [Environment split](./environment-split.md#excepción-tablas-qa_)), `scheduled_reports`, `feedback` / `feedback_notifications` / `feedback_subtasks`, `ocr_test_submissions`, `bank_credential_definitions`, `license_groups`.

Cada tabla tiene RLS habilitado.

### 4. Edge Functions (Deno)

~37 funciones bajo `supabase/functions/*` (ver [Edge Functions](../edge-functions/overview.md) para el listado completo). Ejemplos del workflow core de licencias:

| Función | Trigger | Acción externa |
|---------|---------|----------------|
| `license-register-activate` | Aprobación de request `creation` | `POST /agregar` + `POST /crear` |
| `license-suspend` | Suspensión directa o aprobación | `POST /suspender` |
| `license-add-boxes` | Aprobación de request `add_boxes` | `POST /agregar` con `cv_merchant` |
| `user-update` | Maintainer cambia rol/status/password | `auth.admin.updateUserById` |
| `licenses-sync` | Botón "Sincronizar" del dashboard | Pagina el lambda de listado de licencias ViPPO |
| `ocr-collect` | Página pública `/ocr-test` | Reenvía al microservicio OCR (Render) |
| `scheduled-reports-runner` | Cron de reportes programados | Genera CSV → sube a S3 → envía por SES |

El resto cubre catálogos, cashdesks/cashiers/branches, reportes, notificaciones, la Matriz de pruebas QA, y los flujos de auth por email (reset, magic-link).

Todas verifican el JWT, leen el perfil del caller (`status='active'`), aplican `requireRole(...)`, leen el ambiente vía `readEnvironment(req)` y luego usan el **service role** para bypass RLS. Detalle: [Edge Functions](../edge-functions/overview.md).

### 5. Integraciones externas

| Servicio | Para qué | Config |
|----------|----------|--------|
| API ViPPO externa | Registrar/activar/suspender licencias, agregar cajas, catálogos, cashdesks/cashiers/branches | `x-api-key` + `VIPPO_API_KEY`, URLs por par `_QA`/`_PROD` (ver [Environment split](./environment-split.md)) |
| Cloudflare Turnstile | Captcha en login/signup | `VITE_TURNSTILE_SITEKEY` (público) + secret server-side en Supabase Auth |
| Microservicio OCR (Render) | OCR de documentos en la página pública `/ocr-test`, reenviado también por la edge function `ocr-collect` | `VITE_OCR_API_URL` |
| AWS SES | Emails transaccionales (activación, reset, magic-link, notificaciones) y de reportes programados | credenciales en `supabase/functions/_shared/email.ts`, vía `aws4fetch` |
| AWS S3 | Storage de los CSV que genera `scheduled-reports-runner` | vía `aws4fetch` en esa misma función |

Endpoints ViPPO consumidos por el workflow core:

| Endpoint | Body | Uso |
|----------|------|-----|
| `POST /agregar` | merchant flat | Registro inicial + agregar cajas |
| `POST /crear` | merchant flat | Activación, devuelve `apikey_c2p`, `apikey_p2c`, `cv_merchant` |
| `POST /suspender` | `{ identification }` | Suspende un comercio |

### 6. Environment split (QA / Prod)

Un único proyecto Supabase sirve tanto al frontend QA (`qa.*`) como al de Producción (`*`). Cada request del frontend agrega el header `x-environment: qa|prod` (`invokeEdge()` en `src/lib/supabase.ts`); las edge functions lo leen con `readEnvironment(req)` y lo usan para elegir el secret upstream correcto (`_QA`/`_PROD`), validar que la fila leída pertenece al mismo ambiente, y estampar `environment` en cada escritura. RLS **no** aplica el aislamiento por ambiente a nivel DB — la edge function es el único trust boundary.

Detalle completo del mecanismo, la excepción de las tablas `qa_*`, y el patrón de secrets por par: [Environment split](./environment-split.md).

## Decisiones clave

- **No hay backend custom**. Todo lo "server-side" vive como edge function Deno o como RLS policy.
- **Service role solo en edge functions**. La SPA nunca tiene service role.
- **Datos sensibles** (`admin_pwd`, `credential_apikey`, `credential_apikey_2`) **no se persisten en atoms** — solo en memoria de componente o en la tabla destino.
- **Audit log append-only**: nadie en frontend puede `INSERT` ni `UPDATE`. Solo edge functions vía service role.
- **Workflow inmutable**: cada transición de `status` está restringida por una RLS policy específica con `WITH CHECK`.
- **Un solo proyecto Supabase para QA y Prod**: el aislamiento entre ambientes es responsabilidad de la edge function, no de RLS (ver [Environment split](./environment-split.md)).

## Siguientes lecturas

- [Stack tecnológico](./tech-stack.md)
- [Estructura del frontend](./frontend-structure.md)
- [Gestión de estado](./state-management.md)
- [Flujo de auth](./auth-flow.md)
- [Environment split](./environment-split.md)
