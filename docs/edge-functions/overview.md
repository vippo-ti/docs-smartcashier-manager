---
sidebar_position: 1
title: Visión general
---

# Edge Functions

4 edge functions Deno desplegadas en Supabase. Coordinan llamadas a la API ViPPO externa y escriben al `audit_log` con service role.

## Tabla maestra

| Función | Ruta | Trigger | Roles permitidos | API ViPPO |
|---------|------|---------|------------------|-----------|
| [`license-register-activate`](./license-register-activate.md) | `POST /license-register-activate` | Aprobación de `creation` | `operations_manager`, `maintainer` | `/agregar` + `/crear` |
| [`license-suspend`](./license-suspend.md) | `POST /license-suspend` | Suspensión directa o aprobación | `operations_manager`, `maintainer` | `/suspender` |
| [`license-add-boxes`](./license-add-boxes.md) | `POST /license-add-boxes` | Aprobación de `add_boxes` | `operations_manager`, `maintainer` | `/agregar` |
| [`user-update`](./user-update.md) | `POST /user-update` | Maintainer ajusta usuario | `maintainer` | _(ninguno)_ |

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

Todas las edge functions tienen acceso a:

| Variable | Auto-provisionada | Notas |
|----------|:-----------------:|-------|
| `SUPABASE_URL` | ✅ | URL del proyecto |
| `SUPABASE_ANON_KEY` | ✅ | Para verificar JWTs |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Para bypass RLS |
| `VIPPO_API_BASE_URL` | — | Configurar con `supabase secrets set` |
| `VIPPO_API_KEY` | — | Header `x-api-key` para API ViPPO |

## Despliegue

```bash
supabase functions deploy license-register-activate
supabase functions deploy license-suspend
supabase functions deploy license-add-boxes
supabase functions deploy user-update
```

Ver [Despliegue · Edge Functions](../deployment/edge-functions.md).

## Logs

```bash
supabase functions logs <function-name> --tail
```

O desde Supabase Studio → Functions → ver invocaciones.
