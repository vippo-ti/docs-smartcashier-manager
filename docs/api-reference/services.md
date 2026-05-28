---
sidebar_position: 1
title: Servicios
---

# Servicios

Funciones puras async repartidas en varios módulos dentro de `src/services/`. Llamadas desde hooks o componentes. Todas lanzan `{ status, message }` ante error (ver `ApiError` en [tipos](./types#apierror)).

Módulos:

- `license.service.ts` — licencias, requests del workflow clásico, audit log, usuarios, y los updates "reales" sobre Trebol (estado, config, banco, APIs, password admin, sync).
- `admin-change-request.service.ts` — workflow genérico de cambios admin (`admin_change_requests`) sobre entidades que viven en Trebol.
- `branch.service.ts` / `cashdesk.service.ts` / `cashier.service.ts` — listado + mutaciones de estructura del comercio (sucursales, cajas, cajeros).
- `catalogs.service.ts` — catálogos de configuración (read-only).
- `reports.service.ts` — consulta de reportes P2C/C2P.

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

### `syncLicenses()` {#synclicenses}

```ts
async function syncLicenses(): Promise<{ synced: number; total: number }>
```

Invoca edge `licenses-sync`. Sincroniza el universo de merchants de Trebol hacia la tabla `licenses` (Supabase como fuente del frontend). Solo ops/maintainer (gate en la edge fn).

### `getLicenseExtras(cvMerchant)` {#getlicenseextras}

```ts
interface LicenseExtras {
  bank: { cod_banco?: string; numero_cuenta?: string }
  products: { name: string; status: boolean }[]
}

async function getLicenseExtras(cvMerchant: string): Promise<LicenseExtras>
```

Invoca edge `license-extras`. Lee el estado real en Trebol (banco + productos/APIs) de un merchant, para prefill de los formularios de update real. Defaults a `{}` / `[]` si el upstream no los provee.

### `resetAdminPassword(cvMerchant, args)` {#resetadminpassword}

```ts
async function resetAdminPassword(
  cvMerchant: string,
  args: { password?: string; reason: string }
): Promise<{ ok: boolean; regenerated: boolean; emailed: boolean }>
```

Invoca edge `license-reset-admin-pwd`. Resetea/regenera el password del admin del merchant. Si `password` es `undefined`, el backend genera uno fuerte y lo envía por email. **El password nunca se persiste.**

## Updates reales sobre Trebol

Estos updates no usan `license.service.ts` directamente: se encauzan por el workflow de `admin_change_requests` (ver más abajo). Desde la UI se consumen vía hooks dedicados (`useSetLicenseStatus`, `useUpdateLicenseConfig`, `useUpdateLicenseBank`, `useUpdateLicenseApi`), todos los cuales llaman a `createAndApproveAdminChangeRequest` con el `changeType` correspondiente:

| Acción | `changeType` | Payload |
|---|---|---|
| Cambio de estado (Activo/Suspendido/Bloqueado) | `status_change` | `StatusChangePayload` |
| Update de configuración (parcial) | `config_update` | `ConfigUpdatePayload` |
| Update de banco | `bank_update` | `BankUpdatePayload` |
| Toggle de productos/APIs | `api_toggle` | `ApiTogglePayload` |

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
              credential_apikey?, credential_name_1?,
              credential_apikey_2?, credential_name_2? }   // últimos dos solo Banesco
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

Última n entradas con JOIN a profiles para email. Solo Maintainer ve todos (policy `audit_log: maintainer read all`, migración 018). Operations y demás roles solo ven sus propias entradas (`audit_log: read own`).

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

## Admin change requests

Funciones de `src/services/admin-change-request.service.ts`. Workflow genérico de aprobación que apunta a entidades de Trebol (`merchant_license`, `cashdesk`, `cashier`, `branch`). Mismo patrón que `license_requests` pero discriminado por `change_type`.

Dispatcher `change_type` → edge function:

```ts
const EDGE_FN_BY_CHANGE = {
  status_change:   'license-set-status',
  config_update:   'license-update-config',
  cashdesk_change: 'cashdesk-dispatch',
  cashier_change:  'cashier-dispatch',
  branch_change:   'branch-dispatch',
  bank_update:     'license-update-bank',
  api_toggle:      'license-update-api',
}
```

### `createAdminChangeRequest(args, userId)` {#createadminchangerequest}

```ts
interface CreateAdminChangeRequestArgs {
  entityType: EntityType
  entityId: string
  requestedByRole: string
  change: ChangePayload   // unión discriminada por changeType
}

async function createAdminChangeRequest(
  args: CreateAdminChangeRequestArgs,
  userId: string
): Promise<AdminChangeRequest>
```

INSERT en `admin_change_requests` con `status='pending_review'`. Para flujos que pasan por revisión.

### `listAdminChangeRequests(filter?)` {#listadminchangerequests}

```ts
interface AdminChangeRequestFilter {
  entityType?: EntityType
  entityId?: string
  changeType?: ChangeType
  status?: ChangeRequestStatus
}

async function listAdminChangeRequests(
  filter?: AdminChangeRequestFilter
): Promise<AdminChangeRequest[]>
```

Lista según RLS. JOIN con `profiles` para `requestedByEmail`. Filtros opcionales por columna.

### `getAdminChangeRequest(id)` {#getadminchangerequest}

```ts
async function getAdminChangeRequest(id: string): Promise<AdminChangeRequest | undefined>
```

### `reviewAdminChangeRequest(id, reviewerId, action, notes?)` {#reviewadminchangerequest}

```ts
async function reviewAdminChangeRequest(
  id: string,
  reviewerId: string,
  action: 'approve' | 'reject',
  notes?: string
): Promise<void>
```

Para `commercial_manager`. `action='approve'` → `pending_approval`. `action='reject'` → `rejected`.

### `approveAdminChangeRequest(id, approverId, notes?)` {#approveadminchangerequest}

```ts
async function approveAdminChangeRequest(
  id: string,
  approverId: string,
  notes?: string
): Promise<{ ok: boolean; response?: unknown }>
```

Para `operations_manager`/`maintainer`. Lee `change_type`, marca `status='approved'` e invoca la edge fn correspondiente con `{ request_id: id }`. La edge fn lee la fila, llama al Lambda externo, espeja a tablas Supabase y transiciona a `completed` o `failed`.

### `rejectAdminChangeRequest(id, rejectorId, reason?)` {#rejectadminchangerequest}

```ts
async function rejectAdminChangeRequest(
  id: string,
  rejectorId: string,
  reason?: string
): Promise<void>
```

UPDATE `status='rejected'`.

### `createAndApproveAdminChangeRequest(args, userId)` {#createandapproveadminchangerequest}

```ts
async function createAndApproveAdminChangeRequest(
  args: CreateAdminChangeRequestArgs,
  userId: string
): Promise<{ request: AdminChangeRequest; response?: unknown }>
```

Bypass Ops/Maintainer: INSERT con `status='approved'` + invoke inmediato de la edge fn. Mismo patrón que `addBoxesDirect`. Es la base de casi todos los hooks de update real y de estructura del comercio.

## Estructura del comercio

Tres módulos paralelos (`branch.service.ts`, `cashdesk.service.ts`, `cashier.service.ts`), todos con la misma forma: un listado read-only por edge fn y una mutación que delega en `createAndApproveAdminChangeRequest`.

### Branches

```ts
async function listBranches(cvMerchant: string): Promise<Branch[]>
```

Invoca edge `branches-list`. Devuelve `data.branches`.

```ts
interface BranchMutationArgs {
  payload: BranchChangePayload
  entityId: string          // `${cv_merchant}:new:${sucursal}` (upsert/insert) | `${cv_merchant}:${branch_id}`
  requestedByRole: string
}

async function mutateBranch(
  args: BranchMutationArgs,
  userId: string
): Promise<{ response?: unknown }>
```

Crea+aprueba un `branch_change` (edge `branch-dispatch`).

### Cashdesks

```ts
async function listCashdesks(cvMerchant: string): Promise<Cashdesk[]>
```

Invoca edge `cashdesks-list`. Devuelve `data.cashdesks`.

```ts
interface CashdeskMutationArgs {
  payload: CashdeskChangePayload
  entityId: string          // `${cv_merchant}:${id_caja | terminal}`
  requestedByRole: string
}

async function mutateCashdesk(
  args: CashdeskMutationArgs,
  userId: string
): Promise<{ response?: unknown }>
```

Crea+aprueba un `cashdesk_change` (edge `cashdesk-dispatch`). La edge sub-discrimina por `payload.action`.

### Cashiers

```ts
async function listCashiers(cvMerchant: string): Promise<Cashier[]>
```

Invoca edge `cashiers-list`. Devuelve `data.cashiers`.

```ts
interface CashierMutationArgs {
  payload: CashierChangePayload
  entityId: string          // `${cv_merchant}:new:${userName}` (create) | `${cv_merchant}:${user_id}`
  requestedByRole: string
}

async function mutateCashier(
  args: CashierMutationArgs,
  userId: string
): Promise<{ response?: unknown }>
```

Crea+aprueba un `cashier_change` (edge `cashier-dispatch`). La edge sub-discrimina por `payload.action`.

## Catálogos

Funciones de `src/services/catalogs.service.ts`.

### `getCatalogs()` {#getcatalogs}

```ts
async function getCatalogs(): Promise<Catalogs>
```

Invoca edge `catalogs` (`method: 'GET'`). Devuelve `data.catalogs`. `Catalogs` agrupa las tablas de parámetros del backend (estatus/tipo de merchant, bbdd, tasas, comisiones, transacciones, roles openbanking); todos los campos son opcionales. Gated a ops/maintainer en la edge fn.

## Reportes

Funciones de `src/services/reports.service.ts`.

### `fetchReport(filters)` {#fetchreport}

```ts
type ReportProduct = 'P2C' | 'C2P'
type ReportOperation = 'PM' | 'TR' | 'CH' | 'CG' | 'DB' | ''

interface ReportFilters {
  product: ReportProduct
  startDate: string
  endDate: string
  operation: ReportOperation
  cv_merchant: string
}

type ReportRow = Record<string, unknown>

async function fetchReport(filters: ReportFilters): Promise<ReportRow[]>
```

Invoca edge `reports` y normaliza la respuesta a un arreglo de filas-objeto. `normalizePayload` (interno) soporta tres formas de upstream: arreglo de objetos, `{ data: [...], columnas: [...] }` (zip columna↔valor) y `{ data: [objetos] }`. Gated a ops/maintainer.

## Source

- [`src/services/license.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts)
- [`src/services/admin-change-request.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/admin-change-request.service.ts)
- [`src/services/branch.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/branch.service.ts)
- [`src/services/cashdesk.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/cashdesk.service.ts)
- [`src/services/cashier.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/cashier.service.ts)
- [`src/services/catalogs.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/catalogs.service.ts)
- [`src/services/reports.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/reports.service.ts)
