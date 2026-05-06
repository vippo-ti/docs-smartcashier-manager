---
sidebar_position: 5
title: Flujo de auth
---

# Flujo de autenticación

## Adapter pattern

El frontend nunca llama directo a `@supabase/supabase-js` para auth. Pasa por un adapter:

```ts
// src/services/auth.adapter.ts
export const authAdapter = env.MOCK_AUTH ? mockAuthAdapter : supabaseAuthAdapter
```

Ambos adapters implementan la misma interfaz [`AuthAdapter`](../api-reference/types.md#authadapter):

```ts
interface AuthAdapter {
  login(email: string, password: string): Promise<AuthUser>
  signup(email: string, password: string, name: string): Promise<AuthUser>
  logout(): Promise<void>
  getSession(): Promise<AuthUser | null>
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void
}
```

Esto permite probar la UI completa sin Supabase real (mock con localStorage), y cambiar el provider sin tocar el resto del código.

## Diagrama de inicialización

```mermaid
sequenceDiagram
    autonumber
    participant App
    participant AuthProvider
    participant Adapter
    participant Supabase

    App->>AuthProvider: mount
    AuthProvider->>Adapter: onAuthStateChange(callback)
    Adapter->>Supabase: subscribe
    Supabase-->>Adapter: INITIAL_SESSION (user|null)
    Adapter-->>AuthProvider: callback(user)
    AuthProvider->>App: state { user, isLoading: false }
    Note over AuthProvider: Fallback 3s si callback no llega
```

## AuthProvider

[`src/context/AuthContext.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/context/AuthContext.tsx):

```ts
useEffect(() => {
  let mounted = true
  const unsubscribe = authAdapter.onAuthStateChange((user) => {
    if (mounted) setState(buildState(user))
  })

  // Safety net: si el evento nunca llega (red caída, adapter roto),
  // desbloquear UI a los 3s en vez de spinner infinito.
  const fallback = setTimeout(() => {
    if (mounted) setState((s) => (s.isLoading ? buildState(null) : s))
  }, 3000)

  return () => {
    mounted = false
    clearTimeout(fallback)
    unsubscribe()
  }
}, [])
```

`buildState(user)` deriva 4 flags:

```ts
{
  user,
  isLoading: false,
  isAuthenticated: !!user,
  isInactive: !!user && user.status === 'inactive',
}
```

## Importante: deadlock en `onAuthStateChange`

:::warning Constraint Supabase
Nunca hagas `await` de otra llamada Supabase **dentro** del callback de `onAuthStateChange`. El cliente serializa las llamadas y se puede provocar un deadlock que congela el login.

Si necesitas hacer trabajo Supabase reactivo (e.g. cargar perfil), envuelve con `setTimeout(() => ..., 0)` para diferir.
:::

Ejemplo correcto:

```ts
authAdapter.onAuthStateChange((user) => {
  setState(buildState(user))
  if (user) {
    setTimeout(() => {
      // OK: aquí ya estás fuera del callback síncrono
      void loadAdditionalData(user.id)
    }, 0)
  }
})
```

## Status `inactive`

Un usuario nuevo recién signed-up tiene `profiles.status = 'inactive'` por default ([migration 001](../data-model/profiles.md)).

- El frontend detecta `isInactive` y redirige a `/inactive-pending` (`InactivePendingPage`).
- Un `maintainer` debe activar la cuenta vía `/users` (`UserManagementPage` → modal de edit → status `active`).
- La activación dispara la edge function `user-update` que adicionalmente:
  - llama a `auth.admin.updateUserById({ email_confirm: true })` para evitar email de confirmación,
  - envía email de bienvenida con el rol asignado.

## RBAC en rutas

[`src/router/ProtectedRoute.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/router/ProtectedRoute.tsx) define `ProtectedRoute` con prop `allowedRoles`. Si el usuario está autenticado pero su rol no está en la lista → redirige al dashboard. Si no está autenticado → redirige a `/login`.

```tsx
<ProtectedRoute allowedRoles={['operations_manager', 'maintainer']}>
  <AuditLogPage />
</ProtectedRoute>
```

Lista de rutas y permisos: [Roles · Visión general](../roles-and-permissions/overview.md).

## RBAC en DB

Las RLS policies (ver [RLS](../data-model/rls-policies.md)) son **el control de acceso real**. Si alguien bypasea el frontend (DevTools → llama a `supabase.from('licenses').delete()`), Postgres rechaza por RLS.

Las policies usan funciones helper `current_user_role()` y `current_user_status()` que se resuelven a `auth.uid()` del JWT. Ambas son `SECURITY DEFINER` con `SET search_path = public, pg_temp` para resolverse desde cualquier contexto.
