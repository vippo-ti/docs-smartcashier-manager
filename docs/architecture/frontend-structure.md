---
sidebar_position: 3
title: Estructura del frontend
---

# Estructura del frontend

```
src/
├── App.tsx                  # Provider stack + router
├── main.tsx                 # createRoot
├── index.css                # @tailwind base/components/utilities + Inter import
│
├── config/
│   └── env.ts               # VITE_* vars con warning si faltan
│
├── constants/
│   ├── routes.ts            # ROUTES + helpers licenseDetailPath, requestDetailPath
│   └── banks.ts             # VENEZUELAN_BANKS + ALLOWED_BANK_CODES
│
├── context/
│   ├── AuthContext.tsx      # AuthProvider + useAuth
│   └── ThemeContext.tsx     # Dark/light + system
│
├── hooks/                   # Tanstack Query hooks (uno por dominio)
│   ├── useAuth.ts
│   ├── useLicenses.ts       # useLicenses, useLicense
│   ├── useLicenseRequests.ts
│   ├── useLicenseRequest.ts
│   ├── useCreateLicense.ts
│   ├── useReviewRequest.ts
│   ├── useApproveRequest.ts
│   ├── useSuspendLicense.ts
│   ├── useAddBoxes.ts
│   ├── useAuditLog.ts
│   ├── useUsers.ts
│   ├── useDrafts.ts
│   └── useTheme.ts
│
├── layouts/
│   ├── AppLayout.tsx        # Sidebar + TopBar + Outlet (rutas autenticadas)
│   └── AuthLayout.tsx       # Card centrada con gradient ViPPO (login/signup)
│
├── lib/
│   ├── supabase.ts          # createClient con persistSession + autoRefreshToken
│   ├── queryClient.ts       # QueryClient singleton
│   ├── atoms.ts             # Jotai atoms (sessionStorage backed)
│   ├── validation.ts        # Zod schemas
│   ├── password.ts          # Reglas de password strength
│   └── utils.ts             # cn(), formatters
│
├── pages/                   # Top-level routes
│   ├── LoginPage.tsx
│   ├── SignupPage.tsx
│   ├── DashboardPage.tsx
│   ├── CreateLicensePage.tsx
│   ├── LicenseDetailPage.tsx
│   ├── RequestsPage.tsx
│   ├── RequestDetailPage.tsx
│   ├── UserManagementPage.tsx
│   ├── AuditLogPage.tsx
│   └── InactivePendingPage.tsx
│
├── router/
│   ├── index.tsx            # createBrowserRouter
│   └── ProtectedRoute.tsx   # ProtectedRoute, PublicOnlyRoute, RoleGate
│
├── services/
│   ├── auth.adapter.ts      # Selector mock vs supabase
│   ├── auth.mock.ts         # mockAuthAdapter (4 seed users en localStorage)
│   ├── auth.supabase.ts     # supabaseAuthAdapter
│   ├── license.service.ts   # CRUD licenses + requests + audit + users
│   └── draft.service.ts     # CRUD license_request_drafts
│
├── store/                   # (reservado para futuras tiendas Jotai si crece)
│
├── types/
│   ├── auth.ts              # UserRole, AuthUser, AuthAdapter
│   ├── license.ts           # License, LicenseRequest, RequestStatus, RequestType
│   ├── merchant.ts          # Merchant
│   ├── api.ts               # Tipos compartidos con API ViPPO
│   └── draft.ts             # LicenseRequestDraft
│
└── components/
    ├── ui/                  # Primitivos (Button, Card, Input, Modal, Badge, etc.)
    ├── auth/                # LoginForm, SignupForm, RoleGate
    ├── forms/               # CreateLicenseForm
    ├── layout/              # Sidebar, TopBar
    ├── licenses/            # LicenseTable, LicenseFilters, LicenseStatusBadge,
    │                        # CredentialCard, ApiPermissionsIcons,
    │                        # SuspendModal, AddBoxesModal
    ├── requests/            # RequestTable, RequestStatusBadge,
    │                        # ReviewRequestModal, ApproveRequestModal
    ├── drafts/              # DraftsPanel, SaveDraftModal
    └── users/               # UserEditModal
```

## Reglas de organización

- **`pages/`** son los componentes top-level, una por ruta. Mantener delgadas — la lógica vive en hooks y services.
- **`hooks/`** envuelven `useQuery`/`useMutation`. Un hook por entidad/acción.
- **`services/`** son funciones puras async — no usan React. Llaman a `supabase.from()` o `supabase.functions.invoke()`.
- **`components/ui/`** son primitivos reutilizables sin lógica de dominio.
- **`components/<dominio>/`** agrupa por dominio (licenses, requests, drafts, users).

## Alias de imports

`tsconfig.app.json` define el alias `@/*` apuntando a `src/*`:

```ts
import { supabase } from '@/lib/supabase'
import { ROUTES } from '@/constants/routes'
import type { License } from '@/types/license'
```
