---
sidebar_position: 2
title: Hooks
---

# Hooks

Wrappers de Tanstack Query alrededor de los servicios. Convención: un hook por dominio/acción.

## Auth

### `useAuth()`

```ts
function useAuth(): AuthContextValue
```

Wrapper sobre el contexto. Devuelve `{ user, isLoading, isAuthenticated, isInactive, login, signup, logout }`.

## Licenses

### `useLicenses()`

```ts
function useLicenses(): UseQueryResult<License[]>
```

Query `['licenses']`. `staleTime: 0`.

### `useLicense(id)`

```ts
function useLicense(id: string): UseQueryResult<License | undefined>
```

Query `['license', id]`. `enabled: !!id`. Sin override de `staleTime` → usa el default global de 30s.

### `useCreateLicense()`

```ts
function useCreateLicense(): UseMutationResult<LicenseRequest, unknown, CreateRequestPayload>
```

Mutation que llama a `createLicenseRequest`.

### `useSuspendLicense()`

```ts
function useSuspendLicense(): UseMutationResult<void, unknown, { licenseId: string; reason?: string }>
```

Mutation que llama a `suspendLicenseDirect`.

### `useAddBoxes()`

```ts
function useAddBoxes(): UseMutationResult<...>
```

Mutation que llama a `addBoxesDirect` (ops/maintainer) o `createAddBoxesRequest` (workflow).

## License requests

### `useLicenseRequests()`

```ts
function useLicenseRequests(): UseQueryResult<LicenseRequest[]>
```

Query `['license_requests']`. `staleTime: 0`.

### `useLicenseRequest(id)`

```ts
function useLicenseRequest(id: string): UseQueryResult<LicenseRequest | undefined>
```

### `useReviewRequest()`

```ts
function useReviewRequest(): UseMutationResult<void, unknown, { requestId, action, notes? }>
```

Para Comercial. Llama a `reviewRequest`.

### `useApproveRequest()`

```ts
function useApproveRequest(): UseMutationResult<{ license_id: string }, unknown, { requestId, notes? }>
```

Para Ops. Llama a `approveRequest` (que dispatch a edge fn según type).

## Audit & users

### `useAuditLog(limit?)`

```ts
function useAuditLog(limit = 200): UseQueryResult<AuditEntry[]>
```

Query `['audit_log', limit]`. `staleTime: 60s`.

### `useUsers()`

```ts
function useUsers(): UseQueryResult<UserProfile[]>
```

Query `['users']`. `staleTime: 30s`.

Solo Maintainer puede ejecutar (RLS lo enforza).

## Sincronización de licencias

### `useSyncLicenses()`

```ts
function useSyncLicenses(): UseMutationResult<{ synced: number; total: number }>
```

Llama a `syncLicenses` (edge `licenses-sync`). En éxito invalida `['licenses']` y muestra un toast con el conteo. Disparado por el botón "Sincronizar" del dashboard.

## Updates reales (Trebol)

Hooks que encauzan cambios sobre el merchant real vía `createAndApproveAdminChangeRequest` (bypass directo Ops/Maintainer). Todos toman `cvMerchant` + payload y leen `user.id` / `user.role` del contexto de auth.

### `useSetLicenseStatus()`

```ts
function useSetLicenseStatus(): UseMutationResult<
  { request: AdminChangeRequest; response?: unknown },
  unknown,
  { cvMerchant: string; newStatus: 'Activo' | 'Suspendido' | 'Bloqueado'; reason: string }
>
```

`changeType: 'status_change'`. Reemplaza a `useSuspendLicense` para los flujos nuevos (Activo↔Suspendido y → Bloqueado). Invalida `['licenses']`, `['license']` y `['admin_change_requests']`.

### `useUpdateLicenseConfig()`

```ts
function useUpdateLicenseConfig(): UseMutationResult<
  ...,
  unknown,
  { cvMerchant: string; payload: ConfigUpdatePayload }
>
```

`changeType: 'config_update'` (update parcial). Invalida `['licenses']`, `['license']` y `['admin_change_requests']`.

### `useUpdateLicenseBank()`

```ts
function useUpdateLicenseBank(): UseMutationResult<
  ...,
  unknown,
  { cvMerchant: string; payload: BankUpdatePayload }
>
```

`changeType: 'bank_update'`. Invalida `['license-extras', cvMerchant]`.

### `useUpdateLicenseApi()`

```ts
function useUpdateLicenseApi(): UseMutationResult<
  ...,
  unknown,
  { cvMerchant: string; payload: ApiTogglePayload }
>
```

`changeType: 'api_toggle'` (toggles de productos/APIs merchant-wide). Invalida `['license-extras', cvMerchant]`.

### `useResetAdminPassword()`

```ts
function useResetAdminPassword(): UseMutationResult<
  { ok: boolean; regenerated: boolean; emailed: boolean },
  unknown,
  { cvMerchant: string; password?: string; reason: string }
>
```

Llama a `resetAdminPassword`. **No invalida queries** (el password no se muestra). Toast de éxito/error según si se envió email.

### `useLicenseExtras(cvMerchant?)`

```ts
function useLicenseExtras(cvMerchant: string | undefined): UseQueryResult<LicenseExtras>
```

Query `['license-extras', cvMerchant]`. `enabled: !!cvMerchant`, `staleTime: 30s`. Estado real Trebol (banco + productos/APIs) para prefill de formularios.

## Admin change requests

Hooks sobre el workflow genérico de `admin_change_requests`. Los `requestedByRole` / `userId` salen del contexto de auth.

### `useAdminChangeRequests(filter?)`

```ts
function useAdminChangeRequests(filter?: AdminChangeRequestFilter): UseQueryResult<AdminChangeRequest[]>
```

Query `['admin_change_requests', filter ?? {}]`. `staleTime: 0`.

### `useAdminChangeRequest(id?)`

```ts
function useAdminChangeRequest(id: string | undefined): UseQueryResult<AdminChangeRequest | undefined>
```

Query `['admin_change_request', id]`. `enabled: !!id`, `staleTime: 0`.

### `useCreateAdminChangeRequest()` / `useReviewAdminChangeRequest()` / `useApproveAdminChangeRequest()` / `useRejectAdminChangeRequest()` / `useCreateAndApproveAdminChangeRequest()`

Mutaciones que envuelven las funciones homónimas del servicio. Todas invalidan `['admin_change_requests']` (y el detalle individual cuando aplica). `useApprove*` y `useCreateAndApprove*` además invalidan `['licenses']` porque el resultado se espeja a tablas Supabase.

## Estructura del comercio

Cada dominio expone un query de listado (por `cvMerchant`) y una mutación. Las mutaciones inyectan `requestedByRole`/`userId` desde el contexto de auth, así que el caller solo pasa `{ payload, entityId }`.

### `useBranches(cvMerchant?)` / `useMutateBranch(cvMerchant?)`

```ts
function useBranches(cvMerchant: string | undefined): UseQueryResult<Branch[]>
function useMutateBranch(cvMerchant: string | undefined): UseMutationResult<
  ..., unknown, Omit<BranchMutationArgs, 'requestedByRole'>
>
```

Query `['branches', cvMerchant]`, `enabled: !!cvMerchant`, `staleTime: 30s`. La mutación invalida `['branches', cvMerchant]` + `['admin_change_requests']`.

### `useCashdesks(cvMerchant?)` / `useMutateCashdesk(cvMerchant?)`

```ts
function useCashdesks(cvMerchant: string | undefined): UseQueryResult<Cashdesk[]>
function useMutateCashdesk(cvMerchant: string | undefined): UseMutationResult<
  ..., unknown, Omit<CashdeskMutationArgs, 'requestedByRole'>
>
```

Query `['cashdesks', cvMerchant]`, `enabled: !!cvMerchant`, `staleTime: 30s`. Mismo patrón de invalidación.

### `useCashiers(cvMerchant?)` / `useMutateCashier(cvMerchant?)`

```ts
function useCashiers(cvMerchant: string | undefined): UseQueryResult<Cashier[]>
function useMutateCashier(cvMerchant: string | undefined): UseMutationResult<
  ..., unknown, Omit<CashierMutationArgs, 'requestedByRole'>
>
```

Query `['cashiers', cvMerchant]`, `enabled: !!cvMerchant`, `staleTime: 30s`. Mismo patrón de invalidación.

## Catálogos y reportes

### `useCatalogs()`

```ts
function useCatalogs(): UseQueryResult<Catalogs>
```

Query `['catalogs']`. `staleTime: 5min`, `gcTime: 10min` — datos casi estáticos, se cachean agresivamente.

### `useReport()`

```ts
function useReport(): UseMutationResult<ReportRow[], { status: number; message: string }, ReportFilters>
```

Mutación (no query) sobre `fetchReport`. La consulta de reportes es bajo demanda por filtros, por eso es mutation y no se cachea.

## Drafts

### `useDrafts()`

```ts
function useDrafts(): {
  drafts: LicenseRequestDraft[]
  isLoading: boolean
  saveDraft: (title: string, payload: object) => Promise<void>
  deleteDraft: (id: string) => Promise<void>
}
```

Suscribe a Supabase Realtime sobre `license_request_drafts` para sync cross-tab.

### `useEditDraft(atom, defaults)`

```ts
function useEditDraft<T extends object>(
  atom: WritableAtom<T | null, [T | null], void>,
  defaults: T
): {
  value: T
  patch: <K extends keyof T>(key: K, next: T[K]) => void
  setAll: (next: T) => void
  clear: () => void
}
```

Scratch por-registro respaldado por un atom de Jotai en `sessionStorage`. Reemplazo directo de `useState` en modales de edición: los valores en vuelo sobreviven al cierre/apertura del modal dentro de la misma pestaña; se limpian en `onSuccess`. **Los campos sensibles no deben formar parte del shape `T`** (ver contrato en `atoms.ts`).

## Theme

### `useTheme()`

```ts
function useTheme(): {
  theme: 'light' | 'dark'
  toggle: () => void
  setTheme: (t: 'light' | 'dark') => void
}
```

Lee el `ThemeContext` (no hay modo `system`). Persiste en `localStorage['vippo_theme']` y aplica la clase al `<html>` para Tailwind dark mode. Lanza si se usa fuera de `ThemeProvider`.

## Patrón de caché / `staleTime`

El default global vive en [`src/lib/queryClient.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/lib/queryClient.ts):

```ts
queries:   { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false }
mutations: { retry: 0 }
```

Es decir: **no** se refetcha al volver visible la pestaña, las queries quedan fresh 30s por defecto, y las mutations no reintentan.

Cada hook puede sobreescribir `staleTime`. Estado real por hook:

| `staleTime` | Hooks |
|---|---|
| `0` (siempre stale, refetch al montar) | `useLicenses`, `useLicenseRequests`, `useAdminChangeRequests`, `useAdminChangeRequest` |
| `30s` | `useLicense` (default), `useUsers`, `useBranches`, `useCashdesks`, `useCashiers`, `useLicenseExtras` |
| `60s` | `useAuditLog` |
| `5min` (`gcTime: 10min`) | `useCatalogs` |

Las mutations **sí** invalidan caché manualmente en `onSuccess` (`queryClient.invalidateQueries`); no basta con re-navegar. Por ejemplo, las mutaciones del workflow admin invalidan `['admin_change_requests']` y, cuando el cambio se espeja a Supabase, también `['licenses']`.

Razón de los `staleTime: 0`: las listas del workflow las trabajan varios usuarios en paralelo, así que conviene refrescarlas siempre al montar. Catálogos al revés: cambian casi nunca, se cachean 5min.
