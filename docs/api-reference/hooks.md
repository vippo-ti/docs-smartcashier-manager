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

Query `['licenses', id]`. `staleTime: 0`.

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

### `useUsers()`

```ts
function useUsers(): UseQueryResult<UserProfile[]>
```

Solo Maintainer puede ejecutar (RLS lo enforza).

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

## Theme

### `useTheme()`

```ts
function useTheme(): {
  theme: 'light' | 'dark' | 'system'
  setTheme: (theme: 'light' | 'dark' | 'system') => void
  resolvedTheme: 'light' | 'dark'
}
```

Persiste en localStorage. Aplica clase al `<html>` para Tailwind dark mode.

## Patrón "staleTime: 0"

Todas las queries usan `staleTime: 0`. Esto significa:

- Refetch al montar el componente.
- Refetch al volver visible la pestaña.
- Mutations no necesitan invalidar cache manualmente — basta con re-navegar.

Razón: el workflow lo trabajan varios usuarios en paralelo, queremos siempre datos frescos al volver al tab.
