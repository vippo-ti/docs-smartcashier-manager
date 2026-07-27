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

## MFA (TOTP)

Solo el rol **`maintainer`** está obligado a usar un segundo factor (TOTP). Se define en [`src/types/auth.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/types/auth.ts):

```ts
export const MFA_REQUIRED_ROLES: ReadonlyArray<UserRole> = ["maintainer"];

export function roleRequiresMfa(role: UserRole): boolean {
  return MFA_REQUIRED_ROLES.includes(role);
}
```

Los otros tres roles (`seller`, `commercial_manager`, `operations_manager`) nunca ven las pantallas de MFA — la UI las salta por completo para ellos. MFA no está prohibido para esos roles, simplemente no se les exige ni se les ofrece desde el flujo estándar.

### AAL1 / AAL2

Supabase Auth expone el concepto de **Authenticator Assurance Level**:

- **AAL1**: sesión válida con solo email+password (o magic-link/OTP). Es lo que obtiene cualquier usuario al loguearse.
- **AAL2**: la sesión además verificó un factor MFA (TOTP) en el request actual.

`AuthAdapter.getAal()` (`src/types/auth.ts`) devuelve `{ currentLevel, nextLevel }`. Para un `maintainer` con un factor TOTP verificado, `nextLevel` es `'aal2'` hasta que complete el challenge — momento en que `currentLevel` pasa a `'aal2'` también. `AuthContext` deriva de esto dos flags booleanos que consume el router:

```ts
requiresMfaEnrollment: boolean; // maintainer sin ningún factor TOTP
requiresMfaChallenge: boolean;  // maintainer con factor, pero sesión en aal1
```

### Gating en el router

[`src/router/ProtectedRoute.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/router/ProtectedRoute.tsx) define tres guards:

- **`ProtectedRoute`**: además de las validaciones normales (auth, inactive), si `user` requiere MFA y no está ya en una página de MFA, redirige a `/mfa/setup` (si `requiresMfaEnrollment`) o `/mfa/challenge` (si `requiresMfaChallenge`) **antes** de evaluar `allowedRoles`. Un maintainer no puede llegar a ninguna ruta protegida sin completar MFA.
- **`PublicOnlyRoute`**: si un usuario autenticado con MFA pendiente visita `/login` o `/signup`, lo manda a `/mfa/setup` o `/mfa/challenge` en vez de al dashboard.
- **`MfaGate`**: gate propio de las páginas `/mfa/setup` y `/mfa/challenge` en `src/router/index.tsx`. Exige sesión autenticada (y no-inactive) pero **deliberadamente no exige AAL2** — sería una contradicción, ya que AAL2 es justo lo que el usuario está tratando de alcanzar en esa página.

```tsx
{
  path: ROUTES.MFA_SETUP,
  element: (
    <MfaGate>
      <MfaSetupPage />
    </MfaGate>
  ),
},
{
  path: ROUTES.MFA_CHALLENGE,
  element: (
    <MfaGate>
      <MfaChallengePage />
    </MfaGate>
  ),
},
```

### Flujo de enrolamiento (`MfaSetupPage`)

[`src/pages/MfaSetupPage.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/pages/MfaSetupPage.tsx):

1. Al montar, si `requiresMfaChallenge` ya es `true` (el usuario ya tiene un factor verificado), redirige de inmediato a `/mfa/challenge` — evita re-enrolar a alguien que solo necesita el código.
2. Si no, dispara `enrollMfa()` (→ `AuthAdapter.enrollTotp()`), que crea un factor **`unverified`** y devuelve `{ qrCode, secret, uri }`. El QR se renderiza en un `<img src={factor.qrCode}>` (es un data URL SVG que ya viene con el prefijo `data:image/svg+xml;utf-8,` — nunca inyectar con `dangerouslySetInnerHTML`) y el secreto se muestra en texto plano con botón de copiar, para apps que no leen QR.
3. El usuario ingresa el código de 6 dígitos de su app autenticadora. `verifyMfaCode(code)` internamente crea un challenge (`createMfaChallenge(factorId)`) y lo verifica (`verifyMfaChallenge({ factorId, challengeId, code })`) — al verificar, Supabase promueve la sesión a AAL2 y el cliente la auto-refresca.
4. Éxito → toast + navega a la ruta original (`location.state.from`) o al dashboard.

El enrolamiento es **idempotente por diseño**: un segundo mount (hot reload) vuelve a llamar `enrollTotp()` y reemplaza el factor previo — está guardado detrás del check de `requiresMfaChallenge` para no gastar una llamada innecesaria una vez que ya existe un factor verificado.

### Flujo de challenge (`MfaChallengePage`)

[`src/pages/MfaChallengePage.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/pages/MfaChallengePage.tsx): pide el código TOTP de 6 dígitos y llama al mismo `verifyMfaCode(code)` que el setup (crea challenge + verifica). Si el usuario ya no tiene un factor verificado (por ejemplo otro maintainer se lo eliminó), muestra un aviso y un botón para ir a `/mfa/setup` en vez del form. Muestra el AAL actual/objetivo (`aal.currentLevel → aal.nextLevel`) como ayuda de diagnóstico.

### Desenrolar

`AuthAdapter.unenrollMfa(factorId)` remueve un factor — la propia regla de supabase-js exige que la sesión ya esté en AAL2 para poder desenrolar (no se puede quitar el segundo factor sin haberlo probado primero). No hay UI de autoservicio para esto en el momento de escribir este doc más allá de lo que expone `useAuth()`; recuperar acceso perdido (app autenticadora extraviada) requiere que otro `maintainer` intervenga.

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
