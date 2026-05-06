---
sidebar_position: 2
title: Mock Auth
---

# Mock Auth

Permite trabajar el frontend sin Supabase real. Activado con `VITE_MOCK_AUTH=true` (default).

## Cómo funciona

El selector en [`src/services/auth.adapter.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/auth.adapter.ts) escoge entre dos implementaciones:

```ts
export const authAdapter = env.MOCK_AUTH ? mockAuthAdapter : supabaseAuthAdapter
```

`mockAuthAdapter` (en [`auth.mock.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/auth.mock.ts)) usa **localStorage** para sesión y usuarios.

## Usuarios pre-cargados (seeds)

```ts
const SEED_USERS = [
  { email: 'seller@vippo.com',     role: 'seller',             password: 'test123' },
  { email: 'commercial@vippo.com', role: 'commercial_manager', password: 'test123' },
  { email: 'operations@vippo.com', role: 'operations_manager', password: 'test123' },
  { email: 'maintainer@vippo.com', role: 'maintainer',         password: 'test123' },
]
```

Todos `status='active'`. Se escriben a `localStorage['vippo_auth_users']` la primera vez que se llama `readUsers()`.

## Comportamiento

| Operación | Mock | Supabase real |
|-----------|------|---------------|
| `login(email, password)` | Match contra localStorage | API call |
| `signup(email, password, name)` | Insert en localStorage con `status='inactive'` | INSERT auth.users + trigger |
| `logout()` | Remove session key | `auth.signOut()` |
| `getSession()` | Read localStorage | `auth.getSession()` |
| `onAuthStateChange(cb)` | Emite `INITIAL_SESSION` async | Igual |

## Limitaciones del mock

- **No hay RLS**: queries Supabase no funcionan. Cualquier servicio que llame a `supabase.from(...)` falla en mock mode.
- **No hay edge functions**: invocaciones lanzan error.
- **El "DB" es localStorage**: no hay relaciones, ni FKs, ni triggers.

## Para qué SÍ sirve

- Probar la UI: navegación, layouts, sidebar dinámico, theme toggle.
- Validar formularios y validaciones Zod.
- Demo offline de la app.
- Testing E2E de flujos sin backend.

## Para qué NO sirve

- Probar workflow real (necesitas Supabase real).
- Probar edge functions.
- Probar performance de queries.

## Cambiar a Supabase real

```bash
# .env.local
VITE_MOCK_AUTH=false
VITE_SUPABASE_URL=https://<ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=eyJ...
```

Reinicia `npm run dev`.

## Reset de mock data

Para volver a los seeds:

```js
// en consola del navegador
localStorage.removeItem('vippo_auth_users')
localStorage.removeItem('vippo_auth_session')
```

Refresca la página. Los seed users vuelven al primer login.
