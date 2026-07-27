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
- `bank.service.ts` — bancos afiliados por merchant (N-bancos), vía workflow admin (`bank_change`).
- `group.service.ts` — grupos de licencias (`license_groups`), CRUD directo sobre Supabase (no pasa por Trebol).
- `catalogs.service.ts` — catálogos de configuración (read-only).
- `reports.service.ts` — consulta de reportes P2C/C2P.
- `scheduled-reports.service.ts` — reportes programados (cron) por email.
- `feedback.service.ts` — feedback de usuarios (bugs/mejoras/soporte), subtareas y notificaciones de feedback.
- `notification.service.ts` / `notification.routes.ts` — envío de broadcasts a usuarios y catálogo de rutas para el link del broadcast.
- `qa.service.ts` — matriz de pruebas QA / control de cambios (`qa_*`), solo maintainer.
- `ocr.service.ts` — prueba manual del servicio externo de OCR de comprobantes de pago.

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

### `resendCredentials(cvMerchant)` {#resendcredentials}

```ts
async function resendCredentials(cvMerchant: string): Promise<{ ok: boolean; emailed: boolean }>
```

Invoca edge `license-resend-credentials`. Reenvía el email de activación/credenciales de una licencia ya existente al correo del admin registrado. El tipo de credenciales (SmartCashier vs API) depende de la configuración actual de la licencia en Trebol.

### `assignLicense(licenseId, sellerId)` {#assignlicense}

```ts
async function assignLicense(licenseId: string, sellerId: string | null): Promise<void>
```

UPDATE directo de `licenses.assigned_to` (no pasa por Trebol ni por el workflow de `admin_change_requests`). RLS restringe la escritura a `commercial_manager` + `maintainer`; un trigger en DB bloquea a `operations_manager`. `sellerId: null` retira la asignación.

### `listSellers()` {#listsellers}

```ts
interface SellerProfile {
  id: string
  full_name: string
  email: string
}

async function listSellers(): Promise<SellerProfile[]>
```

Invoca edge `sellers-list`. Lista vendedores activos (`profiles` con rol `seller`) sin relajar la RLS de `profiles` en el cliente. Usado para poblar el `Select` de `ReassignLicenseModal`.

## Updates reales sobre Trebol

Estos updates no usan `license.service.ts` directamente: se encauzan por el workflow de `admin_change_requests` (ver más abajo). Desde la UI se consumen vía hooks dedicados (`useSetLicenseStatus`, `useUpdateLicenseConfig`, `useUpdateLicenseBank`, `useUpdateLicenseApi`, `useMutateBank`, `useUpdateMerchantData`), todos los cuales llaman a `createAndApproveAdminChangeRequest` (o, para `merchant_data_update` en modo `request`, a `createAdminChangeRequest`) con el `changeType` correspondiente:

| Acción | `changeType` | Payload |
|---|---|---|
| Cambio de estado (Activo/Suspendido/Bloqueado) | `status_change` | `StatusChangePayload` |
| Update de configuración (parcial) | `config_update` | `ConfigUpdatePayload` |
| Update de banco (single-bank, legacy) | `bank_update` | `BankUpdatePayload` |
| Toggle de productos/APIs | `api_toggle` | `ApiTogglePayload` |
| Afiliar / editar credenciales / desafiliar banco (N-bancos) | `bank_change` | `BankChangePayload` |
| Datos básicos del merchant (nombre, identificación, contacto, nombre comercial) | `merchant_data_update` | `MerchantDataUpdatePayload` |

`bank_update` y `bank_change` coexisten: `bank_update` es el flujo legacy de un solo banco (`EditBankModal`, `useUpdateLicenseBank`); `bank_change` es el flujo N-bancos más nuevo (`BanksSection`, `useMutateBank`) que soporta múltiples bancos afiliados por merchant con credenciales propias por banco.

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
  status_change:        'license-set-status',
  config_update:        'license-update-config',
  cashdesk_change:      'cashdesk-dispatch',
  cashier_change:       'cashier-dispatch',
  branch_change:        'branch-dispatch',
  bank_change:          'bank-dispatch',
  bank_update:          'license-update-bank',
  api_toggle:           'license-update-api',
  merchant_data_update: 'merchant-data-update',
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

## Bancos (N-bancos)

Funciones de `src/services/bank.service.ts`. Gestión de múltiples bancos afiliados por merchant (a diferencia del `bank_update` legacy de un solo banco).

### `listBanks(cvMerchant)` {#listbanks}

```ts
interface BankAffiliation {
  cod_banco: string
  numero_cuenta?: string
  telefono?: string
  estatus: boolean
  sucursal_id: number
  credentials: { credential_key: string; fields: Record<string, string> }[]
}

async function listBanks(cvMerchant: string): Promise<BankAffiliation[]>
```

Invoca edge `banks-list`. Devuelve `data.banks` — estado real en Trebol de cada banco afiliado y sus credenciales.

### `getBankCredentialDefinitions()` {#getbankcredentialdefinitions}

```ts
async function getBankCredentialDefinitions(): Promise<BankCredentialDefinition[]>
```

Lee la tabla `bank_credential_definitions` (metadata: qué campos de credencial pide cada banco, orden de display). Read-only, ordenado por `order`.

### `mutateBank(args, userId)` {#mutatebank}

```ts
interface BankMutationArgs {
  payload: BankChangePayload   // action: 'affiliate' | 'update_credentials' | 'disaffiliate'
  entityId: string
  requestedByRole: string
}

async function mutateBank(args: BankMutationArgs, userId: string): Promise<{ response?: unknown }>
```

Crea+aprueba un `bank_change` (edge `bank-dispatch`) vía `createAndApproveAdminChangeRequest`. Sub-discriminado por `payload.action`: afiliar un banco nuevo, editar sus credenciales, o desafiliarlo.

## Grupos de licencias

Funciones de `src/services/group.service.ts`. CRUD directo sobre `license_groups` — a diferencia de la mayoría de mutaciones de licencia, **no** pasa por Trebol ni por el workflow de `admin_change_requests` (es metadata puramente de Supabase para agrupar licencias en la UI).

### `getGroups()` / `createGroup(name)` / `updateGroup(id, name)` / `deleteGroup(id)`

```ts
interface MerchantGroup {
  id: string
  name: string
  createdAt: string
  updatedAt: string
}

async function getGroups(): Promise<MerchantGroup[]>
async function createGroup(name: string): Promise<MerchantGroup>
async function updateGroup(id: string, name: string): Promise<MerchantGroup>
async function deleteGroup(id: string): Promise<void>
```

Todas filtran/escriben `.eq('environment', env.ENVIRONMENT)`. `getGroups` ordena por `name`.

### `updateLicenseGroup(licenseId, groupId)` {#updatelicensegroup}

```ts
async function updateLicenseGroup(licenseId: string, groupId: string | null): Promise<void>
```

UPDATE de `licenses.group_id`. `groupId: null` quita la licencia del grupo.

## Reportes programados

Funciones de `src/services/scheduled-reports.service.ts`. Envío periódico por email de los mismos reportes P2C/C2P que `reports.service.ts` expone bajo demanda.

### `listScheduledReports()` {#listscheduledreports}

```ts
type ScheduledReportFrequency = 'daily' | 'weekly' | 'monthly'

interface ScheduledReport {
  id: string
  email: string
  frequency: ScheduledReportFrequency
  cronExpression: string
  reportNumbers: number[]   // 1=VALIDACIONES, 2=VUELTOS, 3=C2P, 4=CREDICARD, 5=PAYALL
  enabled: boolean
  environment: 'qa' | 'prod'
  cvMerchant: string | null
  lastSentAt: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
}

async function listScheduledReports(): Promise<ScheduledReport[]>
```

Lectura directa vía PostgREST (`.eq('environment', env.ENVIRONMENT)`); RLS maintainer-only aplica igual sobre la anon key. Ordenado por `email`.

### `createScheduledReport(input)` / `updateScheduledReport(id, patch)` / `deleteScheduledReport(id)` {#createscheduledreport}

```ts
interface CreateScheduledReportInput {
  email: string
  frequency: ScheduledReportFrequency
  reportNumbers: number[]
  enabled: boolean
  cvMerchant: string | null
}
type UpdateScheduledReportInput = Partial<CreateScheduledReportInput>

async function createScheduledReport(input: CreateScheduledReportInput): Promise<ScheduledReport>
async function updateScheduledReport(id: string, patch: UpdateScheduledReportInput): Promise<ScheduledReport>
async function deleteScheduledReport(id: string): Promise<void>
```

Las tres pasan por la edge fn `scheduled-reports` (`POST`/`PATCH`/`DELETE`) — es la única vía para mutar, porque la Edge Function mantiene sincronizados la fila en DB y el `cron.job` de Postgres (`cronExpression` se deriva server-side de `frequency`). En `updateScheduledReport`, pasar `cvMerchant: null` explícito borra el filtro por merchant; omitirlo (`undefined`) lo deja como está.

## Feedback

Funciones de `src/services/feedback.service.ts`. Feedback de usuarios (bugs, mejoras, soporte, elogios) con workflow de análisis/resolución, subtareas de seguimiento, y notificaciones in-app.

### `getFeedbackList(filters?, page?, isMaintainer?)` {#getfeedbacklist}

```ts
async function getFeedbackList(
  filters?: { status?: FeedbackStatus; feedbackType?: FeedbackType },
  page = 1,
  isMaintainer = false
): Promise<{ data: Feedback[]; count: number }>
```

Lee la vista `feedback_users` (join con perfil del autor), paginado (`PAGE_SIZE = 20`), filtrado por `environment`. Si `isMaintainer` es `false`, se agrega `.eq('user_id', <usuario actual>)` — cada usuario solo ve su propio feedback salvo el maintainer.

### `getFeedbackById(id)` / `getFeedbackSubtasks(feedbackId)`

```ts
async function getFeedbackById(id: string): Promise<Feedback | undefined>
async function getFeedbackSubtasks(feedbackId: string): Promise<FeedbackSubtask[]>
```

### `createFeedback(payload, userId, currentRoute)` {#createfeedback}

```ts
interface CreateFeedbackPayload {
  feedbackType: FeedbackType
  note: string
  appOrigin: 'dashboard' | 'smartcashier' | 'otro'
  screenshot?: File
}

async function createFeedback(
  payload: CreateFeedbackPayload,
  userId: string,
  currentRoute: string
): Promise<Feedback>
```

Sube el screenshot (si viene) a Storage (`feedback-screenshots`), captura telemetría del cliente (`browser`/`os`/`screenResolution` vía `navigator.userAgent` + `window.screen`), e inserta en `feedback`. Estado inicial: `resuelto` si el tipo es auto-resuelto (`elogio`, ver `isAutoResolved` en [tipos](./types#feedback)), si no `en_analisis`.

### `updateFeedback(id, payload, maintainerId)` {#updatefeedback}

```ts
interface UpdateFeedbackPayload {
  status?: FeedbackStatus
  resolutionNotes?: string
  resolutionScreenshot?: File
  commitHash?: string
  deploymentTimestamp?: string
  priority?: Priority | null
  urgency?: Urgency | null
  feasible?: boolean | null
  analysisNotes?: string | null
}

async function updateFeedback(id: string, payload: UpdateFeedbackPayload, maintainerId: string): Promise<Feedback>
```

Update parcial (solo campos presentes). Si viene `feasible`, también estampa `analyzed_by`/`analyzed_at` con el maintainer y timestamp actual. Si viene `resolutionScreenshot`, se sube antes de guardar la URL.

### Subtareas — `createSubtask` / `updateSubtask` / `deleteSubtask`

```ts
async function createSubtask(feedbackId: string, payload: { title: string; category: SubtaskCategory }): Promise<FeedbackSubtask>
async function updateSubtask(id: string, payload: Partial<{ title: string; category: SubtaskCategory; completed: boolean; sortOrder: number }>): Promise<FeedbackSubtask>
async function deleteSubtask(id: string): Promise<void>
```

`createSubtask` calcula `sort_order` como el máximo existente + 1. El progreso ponderado se calcula client-side con `calculateProgress(subtasks)` (25% por categoría: planificación/desarrollo/pruebas/producción — ver `FeedbackProgress` en [tipos](./types#feedback)).

### Notificaciones de feedback — `getNotifications` / `getUnreadNotificationCount` / `markNotificationRead` / `markAllNotificationsRead`

```ts
async function getNotifications(userId: string): Promise<FeedbackNotification[]>
async function getUnreadNotificationCount(userId: string): Promise<number>
async function markNotificationRead(id: string): Promise<void>
async function markAllNotificationsRead(userId: string): Promise<void>
```

`getNotifications` trae hasta 50, con JOIN a `feedback` (resumen) y `profiles` (nombre del remitente si aplica). Usadas por `FeedbackNotificationBell`.

## Notificaciones (broadcast)

Funciones de `src/services/notification.service.ts`. Envío de anuncios/broadcasts a usuarios — reutiliza la tabla `feedback_notifications` con `type: 'broadcast'`.

### `sendBroadcast(payload)` {#sendbroadcast}

```ts
interface BroadcastPayload {
  message: string
  recipientUserIds?: string[]
  recipientRoles?: UserRole[]
  linkPath?: string | null
  linkLabel?: string | null
}
interface BroadcastResult {
  ok: boolean
  sent: number
  reason?: string
}

async function sendBroadcast(payload: BroadcastPayload): Promise<BroadcastResult>
```

Invoca edge `notify-broadcast`. Puede dirigirse a IDs de usuario específicos, a roles completos, o ambos combinados. `linkPath`/`linkLabel` opcionales agregan un CTA a la notificación (opciones predefinidas en `BROADCAST_LINK_OPTIONS`, `src/services/notification.routes.ts` — dashboard, licencias, solicitudes, reportes, matriz QA, feedback, etc.).

## Matriz de pruebas QA

Funciones de `src/services/qa.service.ts`. Control de cambios / matriz de pruebas manuales sobre las tablas `qa_products` / `qa_banks` / `qa_template_tests` / `qa_deployments` / `qa_deployment_tests` / `qa_test_executions` / `qa_test_evidence` (migración `022`). Solo maintainer (RLS). **Las tablas `qa_*` no tienen columna `environment`**: un control de cambios cubre QA y Prod a la vez; el ambiente es un atributo de cada ejecución (`qa_test_executions.environment`).

### Productos y bancos — `listQaProducts` / `createQaProduct` / `listQaBanks` / `createQaBank` / `updateQaBank`

```ts
async function listQaProducts(): Promise<QaProduct[]>
async function createQaProduct(name: string): Promise<QaProduct>
async function listQaBanks(productId: string): Promise<QaBank[]>
async function createQaBank(input: { productId: string; code: string; name: string }): Promise<QaBank>
async function updateQaBank(id: string, input: { code?: string; name?: string; active?: boolean }): Promise<void>
```

### Plantilla — `listQaTemplateTests` / `createQaTemplateTest` / `updateQaTemplateTest` / `deleteQaTemplateTest` {#qatemplatetests}

```ts
interface QaTemplateTestInput {
  category: string
  title: string
  steps?: string | null
  expectedSuccess?: string | null
  expectedError?: string | null
  scenarios: QaScenarios          // 'both' | 'success_only' | 'error_only'
  bankScoped: boolean
  bankCodes?: string[] | null     // null ⇒ todos los bancos activos del producto
  displayOrder?: number
  active?: boolean
}

async function listQaTemplateTests(productId: string): Promise<QaTemplateTest[]>
async function createQaTemplateTest(productId: string, userId: string, input: QaTemplateTestInput): Promise<QaTemplateTest>
async function updateQaTemplateTest(id: string, input: QaTemplateTestInput): Promise<void>
async function deleteQaTemplateTest(id: string): Promise<void>
```

La plantilla es el catálogo maestro de pruebas por producto; cada control de cambios instancia una copia (snapshot) de la plantilla activa al crearse.

### Controles de cambios (despliegues) — `listQaDeployments` / `createQaDeployment` / `deleteQaDeployment` / `getQaDeploymentDetail` {#createqadeployment}

```ts
async function listQaDeployments(): Promise<QaDeployment[]>

async function createQaDeployment(input: {
  productId: string
  name: string
  version?: string
  description?: string
  userId: string
}): Promise<QaDeployment>

async function deleteQaDeployment(id: string): Promise<void>

async function getQaDeploymentDetail(id: string): Promise<QaDeploymentDetail>
```

`createQaDeployment` instancia la matriz desde la plantilla: los tests `bankScoped` se expanden a una fila por banco activo aplicable (`bankCodes: null` ⇒ todos los bancos activos del producto). Falla con 422 si la plantilla no tiene pruebas activas; si el insert de `qa_deployment_tests` falla, borra el deployment huérfano recién creado (draft ⇒ borrable). `getQaDeploymentDetail` arma el detalle completo (deployment + tests + ejecuciones + evidencia + bancos + nombres de perfiles) para la pantalla de matriz.

### Pruebas dinámicas — `addQaDynamicTest` / `deleteQaDeploymentTest` {#addqadynamictest}

```ts
async function addQaDynamicTest(input: {
  deploymentId: string
  category: string
  title: string
  steps?: string
  expectedSuccess?: string
  expectedError?: string
  scenarios: QaScenarios
  bankId?: string | null
  promoteToTemplate: boolean
}): Promise<QaDeploymentTest>

async function deleteQaDeploymentTest(id: string): Promise<void>
```

Pruebas agregadas ad-hoc durante un control de cambios (no vienen de la plantilla). Si `promoteToTemplate` es `true`, la edge fn de cierre (`qa-deployment-lifecycle`) las copia a la plantilla al cerrar el deployment. Usado por `AddDynamicTestModal`.

### Ejecuciones — `upsertQaExecution(input)` {#upsertqaexecution}

```ts
async function upsertQaExecution(input: {
  deploymentTestId: string
  environment: 'qa' | 'prod'
  scenario: 'success' | 'error'
  status: 'pending' | 'passed' | 'needs_fix' | 'repeat'
  comments?: string
  requestPayload?: string
  responsePayload?: string
  userId: string
  deployment: { id: string; status: string }
}): Promise<QaTestExecution>
```

Upsert on-conflict `(deployment_test_id, environment, scenario)` — cada celda de la matriz (test × ambiente × escenario) es una fila. Si el deployment estaba en `draft`, lo promueve a `in_progress` al registrar la primera ejecución. Usado por `ExecutionModal`.

### Evidencia — `uploadQaEvidence` / `deleteQaEvidence` / `getQaEvidenceUrl` {#uploadqaevidence}

```ts
async function uploadQaEvidence(input: { deploymentId: string; executionId: string; file: File; userId: string }): Promise<QaTestEvidence>
async function deleteQaEvidence(evidence: QaTestEvidence): Promise<void>
async function getQaEvidenceUrl(storagePath: string, expiresIn = 3600): Promise<string>
```

Bucket privado `qa-evidence` (maintainer-only). `kind` se infiere del MIME type (`screenshot` si es imagen, si no `attachment`). `getQaEvidenceUrl` genera signed URLs de corta duración porque el bucket no es público.

### Ciclo de vida — `closeQaDeployment` / `reopenQaDeployment` {#closeqadeployment}

```ts
function closeQaDeployment(deploymentId: string): Promise<{ status: string; promoted_to_template?: number }>
function reopenQaDeployment(deploymentId: string, reason: string): Promise<{ status: string }>
```

**Única vía para cerrar/reabrir** — invocan la edge fn `qa-deployment-lifecycle` (RLS bloquea al cliente escribir `status='closed'` directamente y hace read-only a los deployments cerrados). El cierre valida completitud de todas las celdas requeridas; si hay pendientes, la edge fn responde con `incomplete: QaIncompleteItem[]` (test, ambiente, escenario, problema) que el `ServiceError` interno adjunta para mostrar en la UI.

## OCR

Funciones de `src/services/ocr.service.ts`. Herramienta de prueba manual para el servicio externo de OCR de comprobantes de pago (`/admin/ocr-test`).

### `ocrServiceProcess(file)` {#ocrserviceprocess}

```ts
async function ocrServiceProcess(file: File): Promise<OcrApiResponse>
```

POST directo (axios, no Supabase) al servicio OCR externo (`env.OCR_API_URL`), `multipart/form-data`, timeout 60s.

### `ocrCollect(file, payload)` {#ocrcollect}

```ts
interface OcrCollectPayload {
  feedback: 'correct' | 'incorrect'
  ocr_result: OcrApiResponse
  original_filename: string
  file_type: string
}

async function ocrCollect(file: File, payload: OcrCollectPayload): Promise<OcrSubmission>
```

Invoca edge `ocr-collect` (multipart) para archivar el resultado + feedback humano ("¿el OCR acertó?"), usado para curar datos de mejora del modelo. Sube el archivo original a Storage y registra la fila.

### `listOcrSubmissions(limit?)` / `getOcrSubmissionUrl(storagePath)`

```ts
async function listOcrSubmissions(limit = 20): Promise<OcrSubmission[]>
function getOcrSubmissionUrl(storagePath: string): string
```

Lee `ocr_test_submissions` (más recientes primero). `getOcrSubmissionUrl` arma la URL pública del bucket `ocr-submissions`.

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
- [`src/services/bank.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/bank.service.ts)
- [`src/services/group.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/group.service.ts)
- [`src/services/catalogs.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/catalogs.service.ts)
- [`src/services/reports.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/reports.service.ts)
- [`src/services/scheduled-reports.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/scheduled-reports.service.ts)
- [`src/services/feedback.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/feedback.service.ts)
- [`src/services/notification.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/notification.service.ts)
- [`src/services/qa.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/qa.service.ts)
- [`src/services/ocr.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/ocr.service.ts)
