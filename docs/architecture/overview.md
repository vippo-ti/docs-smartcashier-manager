---
sidebar_position: 1
title: Visión general
---

# Arquitectura · Visión general

ViPPO Smart Cashier Manager es una **SPA React** que se comunica con **Supabase** (Postgres + Auth + Edge Functions). Las edge functions, a su vez, llaman a la **API ViPPO externa** para registrar/activar/suspender licencias y agregar cajas.

## Diagrama de alto nivel

```mermaid
flowchart LR
    user[Usuario]
    spa[SPA React 19<br/>Vite + Tailwind]
    sb[(Supabase)]
    auth[Supabase Auth]
    pg[(Postgres + RLS)]
    fns[Edge Functions Deno]
    vippo[API ViPPO externa]

    user --> spa
    spa -->|JWT| auth
    spa -->|REST + RLS| pg
    spa -->|invoke| fns
    fns -->|service role| pg
    fns -->|x-api-key| vippo
    auth --> pg

    sb --- auth
    sb --- pg
    sb --- fns
```

## Componentes principales

### 1. Frontend (SPA)

- **Stack**: React 19, TypeScript, Vite 8, Tailwind 3, React Router 7.
- **Estado servidor**: Tanstack Query 5 con `staleTime: 0` (siempre refetch on mount).
- **Estado cliente**: Jotai 2 con `atomWithStorage` (sessionStorage) para drafts y form scratch.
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
- **Context**: `AuthProvider` se suscribe a `onAuthStateChange` y mantiene `user`, `isLoading`, `isAuthenticated`, `isInactive`.
- **Roles**: `seller`, `commercial_manager`, `operations_manager`, `maintainer` (ver [`src/types/auth.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/types/auth.ts)).

Detalle: [Flujo de auth](./auth-flow.md).

### 3. Postgres + RLS

5 tablas:

- `profiles` — sincronizada con `auth.users` vía trigger `handle_new_user()`.
- `licenses` — licencias activas/suspendidas. Una por `identification`.
- `license_requests` — workflow de solicitudes (creation, suspension, add_boxes).
- `audit_log` — append-only, escrito solo por edge functions.
- `license_request_drafts` — borradores con realtime cross-tab.

Cada tabla tiene RLS habilitado. Ver [Modelo de datos](../data-model/overview.md).

### 4. Edge Functions (Deno)

4 funciones:

| Función | Trigger | Acción externa |
|---------|---------|----------------|
| `license-register-activate` | Aprobación de request `creation` | `POST /agregar` + `POST /crear` |
| `license-suspend` | Suspensión directa o aprobación | `POST /suspender` |
| `license-add-boxes` | Aprobación de request `add_boxes` | `POST /agregar` con `cv_merchant` |
| `user-update` | Maintainer cambia rol/status/password | `auth.admin.updateUserById` |

Todas verifican el JWT, leen el perfil del caller (`status='active'`), aplican `requireRole(...)` y luego usan el **service role** para bypass RLS. Detalle: [Edge Functions](../edge-functions/overview.md).

### 5. API ViPPO externa

Endpoints consumidos:

| Endpoint | Body | Uso |
|----------|------|-----|
| `POST /agregar` | merchant flat | Registro inicial + agregar cajas |
| `POST /crear` | merchant flat | Activación, devuelve `apikey_c2p`, `apikey_p2c`, `cv_merchant` |
| `POST /suspender` | `{ identification }` | Suspende un comercio |

Auth: header `x-api-key` con `VIPPO_API_KEY` (secret en Supabase).

## Decisiones clave

- **No hay backend custom**. Todo lo "server-side" vive como edge function Deno o como RLS policy.
- **Service role solo en edge functions**. La SPA nunca tiene service role.
- **Datos sensibles** (`admin_pwd`, `credential_apikey`, `credential_apikey_2`) **no se persisten en atoms** — solo en memoria de componente o en la tabla destino.
- **Audit log append-only**: nadie en frontend puede `INSERT` ni `UPDATE`. Solo edge functions vía service role.
- **Workflow inmutable**: cada transición de `status` está restringida por una RLS policy específica con `WITH CHECK`.

## Siguientes lecturas

- [Stack tecnológico](./tech-stack.md)
- [Estructura del frontend](./frontend-structure.md)
- [Gestión de estado](./state-management.md)
- [Flujo de auth](./auth-flow.md)
