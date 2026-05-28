---
sidebar_position: 2
title: Componentes de feature
---

# Componentes de feature

Agrupados por dominio en `src/components/`.

## Auth

### `LoginForm`

[`src/components/auth/LoginForm.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/auth/LoginForm.tsx)

- React Hook Form + Zod.
- Persiste `email` en `loginFormAtom` (sessionStorage).
- Submit → `useAuth().login()`.

### `SignupForm`

- Persiste `email` y `name` en `signupFormAtom`.
- Submit → `useAuth().signup()`.
- Tras signup, redirige a `/inactive-pending`.

### `RoleGate`

```tsx
<RoleGate allowedRoles={['operations_manager']}>
  <SuspendButton />
</RoleGate>
```

Renderiza children solo si el rol del user está en `allowedRoles`.

## Layout

### `Sidebar`

[`src/components/layout/Sidebar.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/layout/Sidebar.tsx)

- Menu lateral. Items dinámicos según rol del user.
- Mobile: drawer con backdrop.
- Highlight item activo según ruta.

### `TopBar`

- Header con logo + nombre del user + rol + theme toggle + logout.

### `ThemeToggle`

[`src/components/layout/ThemeToggle.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/layout/ThemeToggle.tsx)

- Botón ícono sol/luna que alterna light ↔ dark vía `useTheme().toggle()`.
- `aria-label` y `title` cambian según el tema activo.

## Licenses

### `LicenseTable`

Tabla del Dashboard. Columnas: identificación, nombre, status badge, total_boxes, fecha.

### `LicenseFilters`

Filtros por status y búsqueda por texto (nombre, RIF o email). El `Select` de status ofrece `all` / `active` / `suspended` / `pending`.

### `LicenseStatusBadge`

```tsx
<LicenseStatusBadge status="active" />
```

Mapea `DashboardRowStatus` a variante de `Badge` (con `dot`) + label en español:

- `active`: `success` → "Activa".
- `suspended`: `warning` → "Suspendida".
- `blocked`: `danger` → "Bloqueada".
- `pending_activation`: `info` → "Sin activar".
- `pending`: `warning` → "Pendiente".

Status desconocido cae a `neutral` con el valor crudo como label.

### `CredentialCard`

Tarjeta que muestra `apikey_c2p`, `apikey_p2c`, `cv_merchant` con botón copy-to-clipboard.

### `ApiPermissionsIcons`

Íconos para cada permiso API habilitado. Mapeo columna DB → etiqueta UI → código corto:

| Columna | Etiqueta | Short |
|---------|----------|-------|
| `api_smart`    | SmartCashier  | SC |
| `api_change`   | Vuelto        | VU |
| `api_charge`   | Cobro         | CO |
| `api_validate` | Validación    | VA |

### `SuspendModal`

Modal que abre `useSuspendLicense()`. Pide razón.

### `AddBoxesModal`

Modal con quantity + sucursales checkbox. Llama `useAddBoxes()`.

### `StatusActionModal`

[`src/components/licenses/StatusActionModal.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/StatusActionModal.tsx)

- Cambia el estado de la licencia en Trebol vía `useSetLicenseStatus()` (target `Activo` / `Suspendido` / `Bloqueado`).
- Título, descripción y variante del botón derivan del `targetStatus`.
- `Bloqueado` es IRREVERSIBLE: exige escribir el `cv_merchant` (o RIF) para confirmar.
- Motivo obligatorio (mín. 3 chars). Bloquea la acción si la licencia no tiene `cv_merchant`.

### `EditConfigModal`

[`src/components/licenses/EditConfigModal.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/EditConfigModal.tsx)

- Edita la configuración de la licencia (`parametros_merchant`) vía `useUpdateLicenseConfig()`. Recortado a **solo Tasa BCV** — banco, APIs y password van en sus propios modales.
- Persiste en `configDraftAtomFamily(license.id)` mediante `useEditDraft`.
- Motivo obligatorio + valida que la Tasa BCV sea numérica. Toast `no_op` si Trebol no detecta cambio.

### `EditBankModal`

[`src/components/licenses/EditBankModal.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/EditBankModal.tsx)

- Cambia banco / número de cuenta del merchant vía `useUpdateLicenseBank()`.
- `Select` de banco poblado desde `VENEZUELAN_BANKS` (`constants/banks`); número de cuenta opcional.
- Motivo obligatorio (mín. 3 chars).

### `EditApiModal`

[`src/components/licenses/EditApiModal.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/EditApiModal.tsx)

- Activa/desactiva productos (permisos API) del merchant vía `useUpdateLicenseApi()` — aplica a todas las sucursales.
- Lista cada producto con checkbox; solo envía los que cambiaron.
- Motivo obligatorio; el botón Guardar se habilita solo si hay cambios.

### `AdminPasswordModal`

[`src/components/licenses/AdminPasswordModal.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/AdminPasswordModal.tsx)

- Regenera (o setea manualmente) el password del admin del merchant vía `useResetAdminPassword()`.
- Por defecto autogenera; checkbox "Definir contraseña manualmente" habilita un `Input` con botón de generación (`generateStrongPassword`).
- El password viaja al backend (cifrado 3DES) y se envía por email; **nunca se muestra persistido en la UI**.
- Motivo obligatorio (mín. 3 chars); password manual mín. 6 chars.

### `BranchesTab`

[`src/components/licenses/BranchesTab.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/BranchesTab.tsx)

- Tabla de sucursales del merchant (`useBranches(cvMerchant)`). Modal interno `BranchActionModal` para crear / editar / desactivar (`useMutateBranch`).
- Acciones solo para `operations_manager` + `maintainer`. Al crear, autogenera el código de sucursal (`<cv_merchant>` + sufijo) y prellena RIF/teléfono desde la sucursal cero.
- Drafts de edición en `branchDraftAtomFamily` vía `useEditDraft`. Motivo obligatorio.

### `CashdesksTab`

[`src/components/licenses/CashdesksTab.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/CashdesksTab.tsx)

- Tabla de cajas (`useCashdesks(cvMerchant)`). Modal interno `CashdeskActionModal` para suspender/reactivar, cambiar terminal, reset de intentos y eliminar (Bloqueado) (`useMutateCashdesk`).
- Hospeda el botón "Agregar cajas" → `AddBoxesModal` (visible para `seller` + ops + maintainer cuando la licencia está `active`). Resto de mutaciones solo ops + maintainer.
- Drafts en `cashdeskDraftAtomFamily`. Motivo obligatorio.

### `CashiersTab`

[`src/components/licenses/CashiersTab.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/licenses/CashiersTab.tsx)

- Tabla de cajeros (`useCashiers(cvMerchant)`). Modal interno `CashierActionModal` para crear / editar / desactivar / reset password (`useMutateCashier`).
- Sucursal y rol se pueblan desde `useBranches` y `useCatalogs`. Al crear, el password se autogenera y vive **solo en estado del componente** — nunca en `sessionStorage`.
- Resto del draft en `cashierDraftAtomFamily`. Acciones solo ops + maintainer. Motivo obligatorio.

:::note Tabs de detalle de licencia
`BranchesTab`, `CashdesksTab` y `CashiersTab` se montan dentro de [`LicenseDetailPage`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/pages/LicenseDetailPage.tsx) (cada uno recibe el `cv_merchant` de la licencia). Manejan el flujo de cambios admin sobre sucursales/cajas/cajeros: cada mutación inserta una fila en `admin_change_requests` y dispara la edge function de dispatch correspondiente (`branch-dispatch` / `cashdesk-dispatch` / `cashier-dispatch`). Ver [Edge Functions · overview](../edge-functions/overview.md).
:::

## Requests

### `RequestTable`

Bandeja de solicitudes. Columnas: tipo, status, vendedor, identificación, fecha.

### `RequestStatusBadge`

```tsx
<RequestStatusBadge status="pending_approval" />
```

5 colores según status:
- `pending_review`: amarillo
- `pending_approval`: azul
- `approved`: cyan
- `completed`: verde
- `rejected`: rojo

### `ReviewRequestModal`

Para Comercial. Botones aprobar/rechazar con campo notas. Notas persistidas en `reviewNotesAtomFamily(requestId)`.

### `ApproveRequestModal`

Para Operaciones. Igual estructura, persiste en `approveNotesAtomFamily(requestId)`.

## Drafts

### `DraftsPanel`

Panel lateral en `/licenses/new` con lista de borradores. Click → carga payload en form.

### `SaveDraftModal`

Pide título y guarda draft via `useDrafts().saveDraft()`.

## Users

### `UserEditModal`

Para Maintainer en `/users`. Campos: status, role, password. Submit → `useUpdateUser()`.

## Forms

### `CreateLicenseForm`

[`src/components/forms/CreateLicenseForm.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/forms/CreateLicenseForm.tsx)

Form completo de creación de licencia. Validación Zod. Persiste en `licenseDraftAtom`. Sensitive fields (`admin_pwd`, `credential_apikey`, `credential_apikey_2`) NO se persisten.

El bloque de credenciales es **condicional al banco** (`watch('bank')`): si el banco es Banesco (`0134`) renderiza dos `Input` de API Key (etiquetas "API Key 1 (change)" y "API Key 2 (validate)") y la zod schema usa `superRefine` para exigir el regex `^[A-Z0-9]{32}$` también en `credential_apikey_2`. Los nombres de credencial son literales hardcodeados (`'change'` / `'validate'`) y no se muestran como inputs. Para cualquier otro banco, el form muestra un único campo "API Key inicial" y al hacer submit envía `credential_name_1`, `credential_apikey_2` y `credential_name_2` como cadenas vacías.
