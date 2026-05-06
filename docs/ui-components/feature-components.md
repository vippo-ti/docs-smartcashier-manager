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

## Licenses

### `LicenseTable`

Tabla del Dashboard. Columnas: identificación, nombre, status badge, total_boxes, fecha.

### `LicenseFilters`

Filtros por status (`active` / `suspended`) y búsqueda por texto.

### `LicenseStatusBadge`

```tsx
<LicenseStatusBadge status="active" />
```

Verde para `active`, rojo para `suspended`.

### `CredentialCard`

Tarjeta que muestra `apikey_c2p`, `apikey_p2c`, `cv_merchant` con botón copy-to-clipboard.

### `ApiPermissionsIcons`

Íconos para cada permiso API habilitado (`api_smart`, `api_change`, `api_charge`, `api_validate`).

### `SuspendModal`

Modal que abre `useSuspendLicense()`. Pide razón.

### `AddBoxesModal`

Modal con quantity + sucursales checkbox. Llama `useAddBoxes()`.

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

Form completo de creación de licencia. ~12 campos. Validación Zod. Persiste en `licenseDraftAtom`. Sensitive fields (`admin_pwd`, `credential_apikey`) NO se persisten.
