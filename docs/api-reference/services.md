---
sidebar_position: 1
title: Servicios (license.service.ts)
---

# Servicios

Funciones puras async expuestas por `src/services/license.service.ts`. Llamadas desde hooks o componentes.

## Licencias

### `getLicenses()` {#getlicenses}

```ts
async function getLicenses(): Promise<License[]>
```

Lista todas las licencias visibles según RLS. Ordenado por `created_at DESC`.

### `getLicense(id)` {#getlicense}

```ts
async function getLicense(id: string): Promise<License | undefined>
```

Una licencia por UUID. `undefined` si no existe o RLS la oculta.

### `suspendLicenseDirect(licenseId, reason?)` {#suspendlicensedirect}

```ts
async function suspendLicenseDirect(licenseId: string, reason?: string): Promise<void>
```

Invoca edge `license-suspend`. Solo ops/maintainer.

### `activateLicenseDirect(requestId)` {#activatelicensedirect}

```ts
async function activateLicenseDirect(requestId: string): Promise<{ license_id: string }>
```

Invoca edge `license-register-activate` directo (bypass workflow). Solo ops/maintainer.

## Add boxes

### `createAddBoxesRequest(payload, userId)` {#createaddboxesrequest}

```ts
interface AddBoxesPayload {
  targetLicenseId: string
  quantity: number
  sucursales: boolean
  requestedByRole: string
}

async function createAddBoxesRequest(
  payload: AddBoxesPayload,
  userId: string
): Promise<LicenseRequest>
```

Crea solicitud `add_boxes` en `pending_review`. Para vendedores que canalizan el pedido por workflow.

### `addBoxesDirect(payload, userId)` {#addboxesdirect}

```ts
async function addBoxesDirect(
  payload: AddBoxesPayload,
  userId: string
): Promise<{ license_id: string; total_boxes: number; added: number }>
```

INSERT con `status='approved'` + invoke edge `license-add-boxes`. Solo ops/maintainer.

## License requests

### `getLicenseRequests()` {#getlicenserequests}

```ts
async function getLicenseRequests(): Promise<LicenseRequest[]>
```

Lista todas las solicitudes según RLS. Hace JOIN con `profiles` para incluir `requestedByEmail`.

### `getLicenseRequest(id)` {#getlicenserequest}

```ts
async function getLicenseRequest(id: string): Promise<LicenseRequest | undefined>
```

### `createLicenseRequest(payload, userId)` {#createlicenserequest}

```ts
interface CreateRequestPayload {
  requestType: 'creation' | 'suspension'
  requestedByRole: string
  merchant: { name, identification, first_name, last_name, email, phone, bank,
              bank_account?, admin_pwd, api_smart, api_change, api_charge, api_validate,
              credential_apikey?, credential_name_1? }
  targetLicenseId?: string
}

async function createLicenseRequest(
  payload: CreateRequestPayload,
  userId: string
): Promise<LicenseRequest>
```

INSERT en `license_requests` con `status='pending_review'`.

### `reviewRequest(id, reviewerId, action, notes?)` {#reviewrequest}

```ts
async function reviewRequest(
  requestId: string,
  reviewerId: string,
  action: 'approve' | 'reject',
  notes?: string
): Promise<void>
```

Para `commercial_manager`. `action='approve'` → `pending_approval`. `action='reject'` → `rejected`.

### `approveRequest(requestId, approverId, notes?)` {#approverequest}

```ts
async function approveRequest(
  requestId: string,
  approverId: string,
  notes?: string
): Promise<{ license_id: string }>
```

Para `operations_manager`/`maintainer`. Lee `request_type` para saber qué edge fn invocar:

```ts
const EDGE_FN_BY_TYPE = {
  creation: 'license-register-activate',
  add_boxes: 'license-add-boxes',
  suspension: 'license-suspend',
}
```

### `rejectRequest(requestId, rejectorId, reason?)` {#rejectrequest}

```ts
async function rejectRequest(
  requestId: string,
  rejectorId: string,
  reason?: string
): Promise<void>
```

UPDATE `status='rejected'`. Funciona para cualquier estado intermedio si RLS lo permite.

## Audit log

### `getAuditLog(limit)` {#getauditlog}

```ts
interface AuditEntry {
  id: number
  userId?: string
  userEmail?: string
  userRole?: string
  action: string
  entityType: string
  entityId?: string
  oldData?: unknown
  newData?: unknown
  metadata?: unknown
  createdAt: string
}

async function getAuditLog(limit = 200): Promise<AuditEntry[]>
```

Última n entradas con JOIN a profiles para email. Ops + Maintainer ven todos. Otros solo los suyos.

## Users (Maintainer)

### `getUsers()` {#getusers}

```ts
interface UserProfile {
  id: string
  email: string
  fullName: string
  role: string
  status: string
  createdAt: string
}

async function getUsers(): Promise<UserProfile[]>
```

### `updateUser(payload)` {#updateuser}

```ts
interface UserUpdatePayload {
  userId: string
  status?: 'active' | 'inactive'
  role?: string
  password?: string
}

interface UserUpdateResult {
  ok: boolean
  changed: string[]
  email_sent: boolean
}

async function updateUser(p: UserUpdatePayload): Promise<UserUpdateResult>
```

Invoca edge `user-update`.

## Source

[`src/services/license.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts)
