---
sidebar_position: 1
title: Visión general
---

# Edge Functions

21 edge functions Deno desplegadas en Supabase. Coordinan llamadas a la API ViPPO/Trebol externa y escriben al `audit_log` con service role. Hay **dos modelos de workflow** que disparan estas funciones:

- **`license_requests`** — flujo clásico sobre licencias propias de Supabase (`creation` / `suspension` / `add_boxes`). Ver [Workflows](../workflows/license-creation.md).
- **`admin_change_requests`** — flujo genérico de aprobación para cambios sobre entidades que viven en Trebol (merchant, sucursal, caja, cajero). Ver [`admin_change_requests`](../data-model/admin-change-requests.md). Los `*-dispatch` y los `license-update-*` / `license-set-status` leen el `{request_id}` y sacan el payload de esa fila (nunca del body del cliente).

> **Trust boundary:** las funciones de mutación reciben solo identificadores (`request_id` / `license_id`) y leen el payload real desde la fila en la DB. El body del cliente nunca decide qué se envía al upstream.

## Licencias · workflow clásico (`license_requests`)

| Función | Ruta | Trigger | Roles | API externa |
|---------|------|---------|-------|-------------|
| [`license-register-activate`](./license-register-activate.md) | `POST /license-register-activate` | Aprobación de `creation` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_AGREGAR_URL` + `VIPPO_LICENSE_CREATE_URL` |
| [`license-add-boxes`](./license-add-boxes.md) | `POST /license-add-boxes` | Aprobación de `add_boxes` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_AGREGAR_URL` |
| [`license-suspend`](./license-suspend.md) | `POST /license-suspend` | Suspensión directa o aprobación | `operations_manager`, `maintainer` | `VIPPO_LICENSE_SUSPEND_URL` |

## Licencias · admin changes (`admin_change_requests`)

| Función | Ruta | Trigger | Roles | API externa |
|---------|------|---------|-------|-------------|
| [`license-set-status`](./license-set-status.md) | `POST /license-set-status` | Aprobación de `status_change` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_STATUS_URL` |
| [`license-update-config`](./license-update-config.md) | `POST /license-update-config` | Aprobación de `config_update` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_CONFIG_URL` |
| [`license-update-bank`](./license-update-bank.md) | `POST /license-update-bank` | Aprobación de `bank_update` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_UPDATE_URL` (`action=bank`) |
| [`license-update-api`](./license-update-api.md) | `POST /license-update-api` | Aprobación de `api_toggle` | `operations_manager`, `maintainer` | `VIPPO_LICENSE_UPDATE_URL` (`action=api`) |
| [`license-reset-admin-pwd`](./license-reset-admin-pwd.md) | `POST /license-reset-admin-pwd` | Acción directa (sin workflow) | `operations_manager`, `maintainer` | `VIPPO_LICENSE_UPDATE_URL` (`action=admin_pwd`) |
| [`license-extras`](./license-extras.md) | `POST /license-extras` | Precarga read-only de banco/APIs en UI | `operations_manager`, `maintainer`, `commercial_manager` | `VIPPO_LICENSE_EXTRAS_URL` (GET) |

## Estructura del comercio (sucursales · cajas · cajeros)

| Función | Ruta | Trigger | Roles | API externa |
|---------|------|---------|-------|-------------|
| [`branches-list`](./branches-list.md) | `POST /branches-list` | Proxy read-only | `operations_manager`, `maintainer`, `commercial_manager` | `VIPPO_BRANCHES_LIST_URL` |
| [`branch-dispatch`](./branch-dispatch.md) | `POST /branch-dispatch` | Aprobación de `branch_change` | `operations_manager`, `maintainer` | `VIPPO_BRANCH_MUTATION_URL` |
| [`cashdesks-list`](./cashdesks-list.md) | `POST /cashdesks-list` | Proxy read-only | `operations_manager`, `maintainer`, `commercial_manager` | `VIPPO_CASHDESKS_LIST_URL` |
| [`cashdesk-dispatch`](./cashdesk-dispatch.md) | `POST /cashdesk-dispatch` | Aprobación de `cashdesk_change` | `operations_manager`, `maintainer` | `VIPPO_CASHDESK_MUTATION_URL` |
| [`cashiers-list`](./cashiers-list.md) | `POST /cashiers-list` | Proxy read-only | `operations_manager`, `maintainer`, `commercial_manager` | `VIPPO_CASHIERS_LIST_URL` |
| [`cashier-dispatch`](./cashier-dispatch.md) | `POST /cashier-dispatch` | Aprobación de `cashier_change` | `operations_manager`, `maintainer` | `VIPPO_CASHIER_MUTATION_URL` |

## Catálogos · reportes · sync

| Función | Ruta | Trigger | Roles | API externa |
|---------|------|---------|-------|-------------|
| [`catalogs`](./catalogs.md) | `POST /catalogs` | Carga de selects en formularios | `operations_manager`, `maintainer`, `commercial_manager` | `VIPPO_CATALOGS_URL` |
| [`reports`](./reports.md) | `POST /reports` | Filtros de la vista Reportes | `operations_manager`, `maintainer` | `VIPPO_REPORTS_URL` |
| [`licenses-sync`](./licenses-sync.md) | `POST /licenses-sync` | Botón "Sincronizar" del dashboard | `operations_manager`, `maintainer` | `VIPPO_LICENSES_LIST_URL` |

## Usuarios y autenticación

| Función | Ruta | Trigger | Roles | API externa |
|---------|------|---------|-------|-------------|
| [`user-update`](./user-update.md) | `POST /user-update` | Maintainer ajusta usuario | `maintainer` | _(ninguna)_ |
| [`auth-request-magic-link`](./auth-request-magic-link.md) | `POST /auth-request-magic-link` | "Enviar enlace mágico" en login | _anónimo (sin JWT)_ | AWS SES |
| [`auth-request-reset`](./auth-request-reset.md) | `POST /auth-request-reset` | "Olvidé mi contraseña" en login | _anónimo (sin JWT)_ | AWS SES |

> **Auth común:** todas las llamadas a la API ViPPO/Trebol usan el header `x-api-key: VIPPO_API_KEY`. Cada función lee su URL upstream desde una secret dedicada (1 var = 1 endpoint, URL completa) — no hay base URL compartido. Las funciones `*-list`, `catalogs`, `reports` y `license-extras` son proxies read-only y **no auditan**.

## Patrón común

Todas las funciones siguen este flujo:

```ts
import { corsHeaders, handleCors } from '../_shared/cors.ts'
import { verifyCallerAndGetProfile, requireRole } from '../_shared/auth.ts'
import { getServiceClient } from '../_shared/supabase.ts'
import { writeAuditLog } from '../_shared/audit.ts'

const ALLOWED_ROLES = ['operations_manager', 'maintainer']

Deno.serve(async (req) => {
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    // 1. Auth
    const caller = await verifyCallerAndGetProfile(req)
    requireRole(caller, ALLOWED_ROLES)

    // 2. Parse body
    const body = await req.json()
    // (opcional: zod validate)

    // 3. Service client (bypass RLS)
    const svc = getServiceClient()

    // 4. Lógica
    // ...

    // 5. Audit log
    await writeAuditLog({ user_id: caller.id, user_role: caller.role, action, ... })

    // 6. Response
    return new Response(JSON.stringify({ ... }), { headers, status: 200 })
  } catch (err) {
    return errorResponse(err.message, 500)
  }
})
```

## Helpers compartidos

En `supabase/functions/_shared/`:

### `auth.ts`

```ts
export async function verifyCallerAndGetProfile(req: Request): Promise<CallerProfile>
export function requireRole(profile: CallerProfile, allowedRoles: string[]): void
```

`verifyCallerAndGetProfile` extrae el JWT del header `Authorization`, lo valida contra Supabase Auth, y luego busca el `profile` correspondiente con service role. Lanza error si:
- Falta el token.
- El token es inválido.
- El profile no existe.
- El profile.status ≠ 'active'.

### `supabase.ts`

```ts
export function getServiceClient(): SupabaseClient
```

Devuelve un cliente Supabase con `SUPABASE_SERVICE_ROLE_KEY`. **Bypass de RLS** — usar con cuidado.

### `audit.ts`

```ts
export async function writeAuditLog(entry: AuditEntry): Promise<void>
```

Inserta una fila en `audit_log` usando service role.

### `cors.ts`

```ts
export const corsHeaders: Record<string, string>
export function handleCors(req: Request): Response | null
```

Responde a preflight `OPTIONS` y agrega headers CORS apropiados.

### `email.ts` + `email-templates.ts`

```ts
export async function sendActivationEmail(args: { to: string; fullName: string; role: string }): Promise<void>
```

Envía email de activación cuando Maintainer activa un usuario.

## Variables de entorno

Auto-provisionadas por Supabase (disponibles en toda función):

| Variable | Notas |
|----------|-------|
| `SUPABASE_URL` | URL del proyecto |
| `SUPABASE_ANON_KEY` | Para verificar JWTs |
| `SUPABASE_SERVICE_ROLE_KEY` | Para bypass RLS |

Secrets que se configuran con `supabase secrets set` (**1 var = 1 endpoint, URL completa** — no hay base URL compartido; promover a prod = update de cada secret):

| Secret | Lo usa |
|--------|--------|
| `VIPPO_API_KEY` | Header `x-api-key` para **todas** las llamadas externas |
| `VIPPO_LICENSE_AGREGAR_URL` + `VIPPO_LICENSE_CREATE_URL` | `license-register-activate` |
| `VIPPO_LICENSE_AGREGAR_URL` | `license-add-boxes` |
| `VIPPO_LICENSE_SUSPEND_URL` | `license-suspend` |
| `VIPPO_LICENSE_STATUS_URL` | `license-set-status` |
| `VIPPO_LICENSE_CONFIG_URL` | `license-update-config` |
| `VIPPO_LICENSE_UPDATE_URL` | `license-update-bank` / `license-update-api` / `license-reset-admin-pwd` (multi-action por `action`) |
| `VIPPO_LICENSE_EXTRAS_URL` | `license-extras` |
| `VIPPO_BRANCHES_LIST_URL` / `VIPPO_BRANCH_MUTATION_URL` | `branches-list` / `branch-dispatch` |
| `VIPPO_CASHDESKS_LIST_URL` / `VIPPO_CASHDESK_MUTATION_URL` | `cashdesks-list` / `cashdesk-dispatch` |
| `VIPPO_CASHIERS_LIST_URL` / `VIPPO_CASHIER_MUTATION_URL` | `cashiers-list` / `cashier-dispatch` |
| `VIPPO_CATALOGS_URL` | `catalogs` |
| `VIPPO_REPORTS_URL` | `reports` |
| `VIPPO_LICENSES_LIST_URL` | `licenses-sync` |

Las funciones `auth-request-*` no llaman a ViPPO: envían email vía **AWS SES** (ver `_shared/email.ts`) y usan la tabla `auth_email_throttle` (cooldown 60s, ver migración 011).

## Despliegue

Cada función se despliega por separado:

```bash
supabase functions deploy <function-name>
# p.ej. supabase functions deploy license-set-status
```

Ver [Despliegue · Edge Functions](../deployment/edge-functions.md).

## Logs

```bash
supabase functions logs <function-name> --tail
```

O desde Supabase Studio → Functions → ver invocaciones.
