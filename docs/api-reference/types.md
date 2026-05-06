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
type LicenseStatus = 'active' | 'suspended'
```

### `RequestStatus`

```ts
type RequestStatus =
  | 'pending_review'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'completed'
```

### `RequestType`

```ts
type RequestType = 'creation' | 'suspension' | 'add_boxes'
```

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
  credential_1: string | { apikey: string }
  credential_name_1: string
  credential_2: string | { apikey: string }
  credential_name_2: string
}
```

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

## Conversión row → tipo

Las funciones `rowToLicense()` y `rowToRequest()` en [`license.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/license.service.ts) hacen el mapeo:
- `snake_case` (Postgres) → `camelCase` (TypeScript).
- Defaults para campos NULL.
- Estructuras anidadas (`merchant`, `activation`).
