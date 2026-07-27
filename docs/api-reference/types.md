---
sidebar_position: 3
title: Tipos TypeScript
---

# Tipos del dominio

Tipos centrales en `src/types/`.

## Auth

### `UserRole`

```ts
type UserRole = 'seller' | 'commercial_manager' | 'operations_manager' | 'maintainer'
```

### `UserStatus`

```ts
type UserStatus = 'inactive' | 'active'
```

### `ROLE_LABELS`

Etiquetas en español para UI:

```ts
const ROLE_LABELS: Record<UserRole, string> = {
  seller: 'Vendedor',
  commercial_manager: 'Gerencia Comercial',
  operations_manager: 'Gerencia Operaciones',
  maintainer: 'Maintainer',
}
```

### `AuthUser`

```ts
interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  status: UserStatus
}
```

### `AuthState`

```ts
interface AuthState {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  isInactive: boolean
}
```

### `AuthAdapter` {#authadapter}

```ts
interface AuthAdapter {
  login(email: string, password: string): Promise<AuthUser>
  signup(email: string, password: string, name: string): Promise<AuthUser>
  logout(): Promise<void>
  getSession(): Promise<AuthUser | null>
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void
}
```

## License

### `LicenseStatus`

```ts
type LicenseStatus = 'active' | 'suspended' | 'blocked' | 'pending_activation'
```

`blocked` es terminal (sin transición de salida); `pending_activation` solo lo fija la creación inicial.

### `RequestStatus`

```ts
type RequestStatus =
  | 'pending_review'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'completed'
```

Nota: `RequestStatus` (workflow clásico `license_requests`) **no** incluye `'failed'`. El estado `'failed'` solo existe en `ChangeRequestStatus`, del workflow `admin_change_requests` (ver más abajo).

### `RequestType`

```ts
type RequestType = 'creation' | 'suspension' | 'add_boxes'
```

### `DashboardRow` / `DashboardRowStatus`

```ts
type DashboardRowStatus = LicenseStatus | 'pending'

interface DashboardRow {
  id: string
  kind: 'license' | 'request'
  merchant: Merchant
  status: DashboardRowStatus
  createdAt: string
}
```

Fila unificada del dashboard: mezcla licencias reales y requests pendientes en una misma tabla.

### `License`

```ts
interface License {
  id: string
  requestId?: string
  merchant: Merchant
  status: LicenseStatus
  totalBoxes: number
  cvMerchant?: string
  activation?: {
    result?: string
    apikey_c2p?: string
    apikey_p2c?: string
    cv_merchant?: string
  }
  createdBy?: string
  createdAt: string
  updatedAt: string
}
```

### `LicenseRequest`

```ts
interface LicenseRequest {
  id: string
  requestType: RequestType
  requestedBy: string
  requestedByRole: string
  requestedByEmail?: string
  status: RequestStatus
  reviewedBy?: string
  reviewedAt?: string
  reviewNotes?: string
  approvedBy?: string
  approvedAt?: string
  approvalNotes?: string
  rejectedBy?: string
  rejectedAt?: string
  rejectionReason?: string
  // merchant snapshot
  merchantName: string
  identification: string
  firstName: string
  lastName: string
  email: string
  phone: string
  bank: string
  bankAccount?: string
  adminPwd: string
  apiSmart: boolean
  apiChange: boolean
  apiCharge: boolean
  apiValidate: boolean
  credentialApikey?: string
  credentialName1?: string
  credentialApikey2?: string   // Banesco-only
  credentialName2?: string     // Banesco-only ('validate')
  // add_boxes
  addBoxesQuantity?: number
  addBoxesSucursales?: boolean
  // workflow links
  targetLicenseId?: string
  licenseId?: string
  createdAt: string
  updatedAt: string
}
```

## Merchant

### `Merchant`

```ts
interface MerchantCredential { apikey: string }
type CredentialField = MerchantCredential | string

interface Merchant {
  name: string
  identification: string
  first_name: string
  last_name: string
  email: string
  phone: string
  bank: string
  bank_account: string
  admin_pwd: string
  api_smart: boolean
  api_change: boolean
  api_charge: boolean
  api_validate: boolean
  credential_1: CredentialField
  credential_name_1: string
  credential_2: CredentialField
  credential_name_2: string
}
```

El helper `getCredentialApikey(field: CredentialField): string` extrae el apikey de un `CredentialField` (`''` si es string o no tiene apikey).

## Drafts

### `LicenseRequestDraft`

```ts
interface LicenseRequestDraft {
  id: string
  createdBy: string
  title: string
  payload: Record<string, unknown>
  createdAt: string
  updatedAt: string
}
```

## Banks

### `Bank`

```ts
interface Bank {
  code: string
  name: string
}
```

### `AllowedBankCode`

```ts
type AllowedBankCode = '0102' | '0114' | '0134' | '0138'
```

Subset estrechado para nuevas creaciones de licencia. Lista completa de bancos disponible en `VENEZUELAN_BANKS` para display de licencias históricas.

## Audit

### `AuditEntry`

Definida en `services/license.service.ts` (no en `types/`):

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
```

## Admin change requests

Definidos en `src/types/admin-change-request.ts`. Workflow genérico de aprobación que apunta a entidades de Trebol. Espeja la migración `012_admin_change_requests.sql`.

### `EntityType` / `ChangeType` / `ChangeRequestStatus`

```ts
type EntityType = 'merchant_license' | 'cashdesk' | 'cashier' | 'branch'

type ChangeType =
  | 'status_change'
  | 'config_update'
  | 'cashdesk_change'
  | 'cashier_change'
  | 'branch_change'
  | 'bank_update'
  | 'api_toggle'

type ChangeRequestStatus =
  | 'pending_review'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'failed'
```

`ChangeRequestStatus` añade `'failed'` respecto a `RequestStatus`: la edge fn marca `failed` si el Lambda externo rechaza el cambio tras la aprobación.

### Payloads (discriminados por `change_type`)

```ts
// status_change — Bloqueado es terminal; 'Sin activar' no es target válido aquí
interface StatusChangePayload {
  new_status: 'Activo' | 'Suspendido' | 'Bloqueado'
  reason: string
}

// config_update — solo se aplican los campos presentes (update parcial)
interface ConfigUpdatePayload {
  version_merchant?: string
  id_tipo_merchant?: string
  id_procesador?: string
  id_tasa?: string
  comision?: number
  maximo_transacciones?: number
  codigo_merchant?: string
  tasa_bcv?: number
  reason: string
}

// cashdesk_change — sub-discriminado por `action`
type CashdeskChangePayload =
  | (CashdeskTarget & { action: 'set_status'; new_status: 'Activo' | 'Suspendido' | 'Bloqueado'; reason: string })
  | (CashdeskTarget & { action: 'remove'; reason: string })
  | (CashdeskTarget & { action: 'change_terminal'; new_terminal: string; reason: string })
  | (CashdeskTarget & { action: 'reset_attempts'; reason: string })
// CashdeskTarget = { cv_merchant: string; id_caja?: string; terminal?: string }

// cashier_change — openbanking_users; password va como blob ya encriptado por el cliente
type CashierChangePayload =
  | (CashierBase & { action: 'create'; branchCommerce: string; userName: string; password: string;
                     firstName: string; lastName: string; phone: string; email: string; rolName: string })
  | (CashierBase & { action: 'update'; user_id: number; userName?: string; firstName?: string;
                     lastName?: string; phone?: string; email?: string; rolId?: number; sucursalId?: number })
  | (CashierBase & { action: 'deactivate'; user_id: number })
  | (CashierBase & { action: 'reset_password'; user_id: number; password: string })
// CashierBase = { cv_merchant: string; reason: string }

// branch_change — sucursales_cobromovil
type BranchChangePayload =
  | (BranchBase & { action: 'upsert'; branch_id?: number; sucursal: string;
                    telefono?: string; rif?: string; tipo_cierre?: string })
  | (BranchBase & { action: 'deactivate'; branch_id: number })
// BranchBase = { cv_merchant: string; reason: string }

// bank_update — bancos_openbanking_clientes
interface BankUpdatePayload {
  cod_banco: string
  numero_cuenta?: string
  reason: string
}

// api_toggle — branches_products, merchant-wide
interface ApiTogglePayload {
  products: { name: string; enabled: boolean }[]
  reason: string
}
```

### `ChangePayload`

Unión discriminada que aparea cada `changeType` con su payload — es lo que se pasa a `createAdminChangeRequest` / `createAndApproveAdminChangeRequest`:

```ts
type ChangePayload =
  | { changeType: 'status_change';   payload: StatusChangePayload }
  | { changeType: 'config_update';   payload: ConfigUpdatePayload }
  | { changeType: 'cashdesk_change'; payload: CashdeskChangePayload }
  | { changeType: 'cashier_change';  payload: CashierChangePayload }
  | { changeType: 'branch_change';   payload: BranchChangePayload }
  | { changeType: 'bank_update';     payload: BankUpdatePayload }
  | { changeType: 'api_toggle';      payload: ApiTogglePayload }
```

### `AdminChangeRequest<P>`

```ts
interface AdminChangeRequest<P = unknown> {
  id: string
  entityType: EntityType
  entityId: string
  changeType: ChangeType
  payload: P
  status: ChangeRequestStatus
  requestedBy: string
  requestedByRole: string
  requestedByEmail?: string
  reviewedBy?: string
  reviewedAt?: string
  reviewNotes?: string
  approvedBy?: string
  approvedAt?: string
  approvalNotes?: string
  rejectedBy?: string
  rejectedAt?: string
  rejectionReason?: string
  externalResponse?: unknown
  createdAt: string
  updatedAt: string
}
```

Aliases por payload tipado: `StatusChangeRequest`, `ConfigUpdateRequest`, `CashdeskChangeRequest`, `CashierChangeRequest`, `BranchChangeRequest`.

## Estructura del comercio

Tipos de las entidades listadas desde Trebol (read models).

### `Branch`

```ts
interface Branch {
  id: number
  sucursal: string
  telefono: string
  rif: string
  estatus: boolean
  tipo_cierre: string
  fecha_creacion: string | null
  fecha_modificacion: string | null
}
```

Definido en `src/types/branch.ts`.

### `Cashdesk` / `EstatusCaja`

```ts
type EstatusCaja = 'Activo' | 'Suspendido' | 'Bloqueado' | 'Sin activar'

interface Cashdesk {
  id: number
  id_caja: string
  terminal: string
  codigo_caja: string // siempre "*****" desde la API
  estatus_caja: EstatusCaja | string
  usuario_caja: string | null
  intentos_codigo_caja: number
  caja_admin: boolean
  sucursal_id: number | null
  sucursal: string | null
  has_active_session: boolean
  fecha_sesion: string | null
  fecha_creacion: string | null
  fecha_modificacion: string | null
}
```

Definido en `src/types/cashdesk.ts`.

### `Cashier`

```ts
interface Cashier {
  id: number
  username: string
  first_name: string
  last_name: string
  phone: string
  email: string
  status: boolean
  rol_id: number
  rol_name: string | null
  sucursal_id: number | null
  sucursal_name: string | null
}
```

Definido en `src/types/cashier.ts`.

## API helpers

Definidos en `src/types/api.ts`.

### `ApiPayload` / `ApiError` / `isApiError` {#apierror}

```ts
interface ApiPayload<T> {
  payload: T
}

interface ApiError {
  status: number
  message: string
  raw?: unknown
}

function isApiError(err: unknown): err is ApiError
```

`ApiError` es la forma que lanzan todas las funciones de servicio (`throw { status, message }`). `isApiError` es el type guard para distinguirlas en `catch`/`onError`.

## Conversión row → tipo

Las funciones `rowToLicense()` y `rowToRequest()` en [`license.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts) hacen el mapeo:
- `snake_case` (Postgres) → `camelCase` (TypeScript).
- Defaults para campos NULL.
- Estructuras anidadas (`merchant`, `activation`).

## Feedback {#feedback}

Tipos del sistema de feedback (`feedback`, `feedback_notifications`, `feedback_subtasks`). Modelan el workflow Kanban interno para que los usuarios reporten errores / sugerencias y `maintainer` los clasifique y resuelva.

### `FeedbackType`

```ts
type FeedbackType =
  | 'error'              // bug real
  | 'mejora'             // feature improvement
  | 'sugerencia'         // idea suelta
  | 'rendimiento'        // latencia / carga
  | 'soporte'            // duda operativa
  | 'logica_negocio'     // discrepancia con reglas de negocio
  | 'elogio'             // (auto-resuelto, no requiere acción)
```

:::tip
`isAutoResolved(type) === true` cuando `type === 'elogio'`. En ese caso el feedback entra directo a `status='resuelto'` y dispara notificación inmediata al autor.
:::

### `FeedbackStatus`

```ts
type FeedbackStatus =
  | 'en_analisis'        // estado inicial (default)
  | 'pendiente'          // aceptado por maintainer, esperando turno
  | 'en_progreso'        // en desarrollo activo
  | 'resuelto'           // cerrado OK (con resolution_screenshot_url opcional)
  | 'rechazado'          // no es un bug real / no aplica
```

### `Priority` / `Urgency`

```ts
type Priority = 'baja' | 'media' | 'alta' | 'critica'
type Urgency  = 'baja' | 'media' | 'alta' | 'critica'
```

> Mantainer puede setear ambos como `null` (aún sin triage).

### `Feedback`

```ts
interface Feedback {
  id: string
  userId: string                    // FK a profiles
  environment: 'qa' | 'prod'
  routeOrScreen: string
  note: string
  feedbackType: FeedbackType
  status: FeedbackStatus
  appOrigin: 'dashboard' | 'smartcashier' | 'otro'
  screenshotUrl: string | null
  resolutionScreenshotUrl: string | null
  browser: string | null            // derivado de navigator.userAgent
  os: string | null                 // derivado de navigator.userAgent
  screenResolution: string | null   // window.screen
  commitHash: string | null        // seteado por maintainer al resolver
  deploymentTimestamp: string | null
  priority: Priority | null
  urgency: Urgency | null
  feasible: boolean | null          // null hasta que maintainer decide
  analysisNotes: string | null
  analyzedBy: string | null         // FK a profiles
  analyzedAt: string | null
  resolutionNotes: string | null
  createdAt: string
  updatedAt: string
}
```

### `FeedbackSubtask` / `SubtaskCategory`

```ts
type SubtaskCategory = 'planificacion' | 'desarrollo' | 'pruebas' | 'produccion'

interface FeedbackSubtask {
  id: string
  feedbackId: string                // FK a feedback
  title: string
  category: SubtaskCategory
  completed: boolean
  sortOrder: number                 // máximo existente + 1 al crear
  createdAt: string
  updatedAt: string
}
```

### `FeedbackProgress`

```ts
interface FeedbackProgress {
  totalPercent: number              // 0..100, ponderado 25% por categoría
  byCategory: Record<SubtaskCategory, { done: number; total: number; percent: number }>
}
```

`calculateProgress(subtasks)` pondera **25% por categoría** (`planificacion`, `desarrollo`, `pruebas`, `produccion`). Si una categoría no tiene subtareas, su 25% se cuenta como completo solo cuando el feedback está `resuelto`.

### `FeedbackNotification`

```ts
type FeedbackNotificationType = 'status_changed' | 'rejected' | 'broadcast'

interface FeedbackNotification {
  id: string
  feedbackId: string | null         // null en broadcasts
  userId: string                    // destinatario
  type: FeedbackNotificationType
  message: string
  senderId: string | null           // null = system / autogenerado
  linkPath: string | null           // ruta in-app (allow-list)
  linkLabel: string | null          // texto del botón "Ir"
  readAt: string | null
  createdAt: string
}
```

> `linkPath` debe estar en la allow-list de `_shared/routes.ts` (`isAllowedRoute`). Si mantenier quiere apuntar a una ruta nueva, primero hay que agregarla al helper — sino la edge function `notify-broadcast` rechaza el body con 400.

## Ver también

- [`services.md#feedback`](./services.md#feedback) — funciones del servicio (`createFeedback`, `updateFeedback`, `createSubtask`, etc.).
- [Sistema de feedback (workflow)](../workflows/feedback-system.md)
- [Tablas `feedback` / `feedback_notifications` / `feedback_subtasks`](../data-model/feedback-system.md)
