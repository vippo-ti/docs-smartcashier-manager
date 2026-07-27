---
sidebar_position: 4
title: Gestión de estado
---

# Gestión de estado

Tres categorías separadas:

| Tipo | Tecnología | Persistencia | Ejemplos |
|------|-----------|--------------|----------|
| Estado servidor | Tanstack Query | Memoria (cache) | `useLicenses`, `useLicenseRequests`, `useAuditLog` |
| Estado cliente | Jotai atoms | sessionStorage | Drafts de form, notas de modal |
| Estado auth | React Context | localStorage (vía Supabase Auth) | `user`, `isLoading`, `isAuthenticated` |

## Tanstack Query

Configuración en [`src/lib/queryClient.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/lib/queryClient.ts):

```ts
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

Default global: **`staleTime: 30s`**, sin refetch on window focus, y las mutations no reintentan (`retry: 0`) — un submit fallido no debe reintentarse solo. La mayoría de los hooks de solo-lectura (catálogos, bancos, cashdesks/cashiers, `useLicense(id)`) heredan este default sin overridearlo.

### Override a `staleTime: 0`

Un subconjunto de hooks **sí** overridea a `staleTime: 0` porque alimentan el workflow de aprobación, donde múltiples usuarios (seller/commercial_manager/operations_manager/maintainer) revisan y aprueban las mismas filas casi en simultáneo y una lectura stale puede llevar a decisiones sobre datos viejos:

- `useLicenses` (`src/hooks/useLicenses.ts`)
- `useLicenseRequests` (`src/hooks/useLicenseRequests.ts`)
- `useAdminChangeRequests` (`src/hooks/useAdminChangeRequests.ts`, dos queries)

```ts
// src/hooks/useLicenses.ts
useQuery({
  queryKey: ['licenses'],
  queryFn: getLicenses,
  staleTime: 0,
})
```

Con `staleTime: 0` esas queries refetchean al montar y no necesitan invalidación manual tras una mutación — basta con re-navegar a la vista. Otros hooks usan valores intermedios explícitos según qué tan volátiles son sus datos, p.ej. `useAuditLog` / `useSellers` / `useUsers` (`30_000`–`60_000`) o `useCatalogs` / `useBanks` (`5 * 60 * 1000`, datos casi estáticos). Ver [`api-reference/hooks.md`](../api-reference/hooks.md) para el detalle hook por hook.

## Jotai atoms

Definidos en [`src/lib/atoms.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/lib/atoms.ts). Todos respaldados por **sessionStorage** (per-tab) usando `atomWithStorage` + `createJSONStorage(() => sessionStorage)`.

### Atoms disponibles

| Atom | Storage key | Contenido |
|------|-------------|-----------|
| `licenseDraftAtom` | `vippo:scratch:license` | Form `/licenses/new` (sin `admin_pwd`, sin `credential_apikey`, sin `credential_apikey_2`, sin `credential_name_1`) |
| `loginFormAtom` | `vippo:scratch:login` | Solo `email` (nunca password) |
| `signupFormAtom` | `vippo:scratch:signup` | `email`, `name` |
| `reviewNotesAtomFamily(requestId)` | `vippo:scratch:review:<id>` | Notas de modal review (per request) |
| `approveNotesAtomFamily(requestId)` | `vippo:scratch:approve:<id>` | Notas de modal approve (per request) |

### Por qué sessionStorage y no localStorage

- **Privacidad**: cerrar el tab borra el scratch. No queda residuo entre sesiones de usuarios distintos en el mismo navegador.
- **Cross-tab sync** se hace por separado vía Supabase realtime sobre `license_request_drafts` — no via atoms.

### Datos sensibles excluidos

`admin_pwd`, `credential_apikey` y `credential_apikey_2` **nunca** se persisten en atoms ni en `license_request_drafts.payload`. Solo viven en memoria del componente (el password se regenera al montar el form) y en la fila destino tras submit.

`credential_name_1` tampoco forma parte del scratch — para Banesco (`bank === '0134'`) se envía el literal `'change'` y para otros bancos se envía vacío; el valor se deriva en cada submit a partir del banco seleccionado, no se persiste.

## Auth Context

[`src/context/AuthContext.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/context/AuthContext.tsx) expone:

```ts
interface AuthState {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  isInactive: boolean   // logueado pero status === 'inactive'
}

interface AuthMethods {
  login(email, password): Promise<AuthUser>
  signup(email, password, name): Promise<AuthUser>
  logout(): Promise<void>
}
```

Se suscribe a `onAuthStateChange` del adapter al montar. Ver [Flujo de auth](./auth-flow.md).

## Drafts (cross-tab)

Los borradores se sincronizan entre tabs via Supabase realtime — no via atoms. Hook [`useDrafts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/hooks/useDrafts.ts) suscribe a la publicación `supabase_realtime` sobre `license_request_drafts`.

Cuando el usuario guarda un draft en un tab, los demás tabs reciben el `INSERT/UPDATE/DELETE` y refrescan su lista.
