---
sidebar_position: 3
title: Convenciones
---

# Convenciones de código

Convenciones específicas del proyecto. Léelas antes de contribuir.

## Naming en DB: inglés siempre

🔴 **Nunca uses español en**:
- Tablas (`solicitudes` ❌ → `requests` ✅)
- Columnas (`fecha_creacion` ❌ → `created_at` ✅)
- Valores de check constraints (`'aprobado'` ❌ → `'approved'` ✅)
- Nombres de policies / triggers / functions
- SQL comments

✅ **UI labels** sí van en español (`ROLE_LABELS`, etc.).

Razón: las migrations y RLS quedan portables, los devs externos pueden leer schema, y SQL tools (Studio, dump, ORMs) trabajan mejor.

## Loaders: preferir Skeleton

🔴 **Evita** spinners de pantalla completa (svg circular animado, divs `animate-spin` que ocupan toda la página) para listas/tablas con datos.

✅ Usa `Skeleton` components de `src/components/ui/Skeleton.tsx`. Tienen el shape del contenido futuro.

🟢 **Excepciones observadas en el código** (no es una regla absoluta de "solo Skeleton"):
- Spinner inline dentro de `Button` cuando `loading=true` (`Button.tsx`), y el mismo patrón replicado a mano en botones con ícono custom (ej. el botón "Sincronizar" de `DashboardPage.tsx`, que anima su ícono SVG mientras `syncMut.isPending`).
- Spinners de sección (no Skeleton) en pantallas de estado transitorio sin forma de contenido previsible: verificación de magic-link (`MagicLinkCallbackPage.tsx`), reset de password (`ResetPasswordPage.tsx`) y procesamiento OCR (`OcrTestPage.tsx`) — todas centran un `<svg>`/`div` `animate-spin` dentro de un contenedor acotado (no full-page) mientras esperan una operación async de duración incierta.

En la práctica: usa Skeleton para listas/detalle con forma conocida; un spinner de sección acotado es aceptable para estados "verificando / procesando" sin contenido previo que mostrar.

## Auth callback: nunca esperar Supabase dentro

🔴 Mal:

```ts
authAdapter.onAuthStateChange(async (user) => {
  if (user) {
    await supabase.from('profiles').select(...)  // ❌ DEADLOCK
  }
})
```

✅ Bien:

```ts
authAdapter.onAuthStateChange((user) => {
  if (user) {
    setTimeout(() => {
      void supabase.from('profiles').select(...)  // ✅ diferido
    }, 0)
  }
})
```

Razón: el cliente Supabase serializa llamadas y un await dentro del callback bloquea el procesamiento del evento de auth.

## Migrations: idempotentes

```sql
CREATE TABLE IF NOT EXISTS ...
CREATE INDEX IF NOT EXISTS ...
DROP POLICY IF EXISTS ...
ADD COLUMN IF NOT EXISTS ...
```

Razón: permite re-aplicar migrations en entornos donde ya se aplicaron parcialmente.

## RLS: helpers SECURITY DEFINER + search_path

```sql
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp        -- ← obligatorio
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid() $$;
```

`SET search_path` evita fallos cuando se llama desde el schema `auth` (e.g. trigger `on_auth_user_created`).

## Edge functions: patrón obligatorio

Cada edge function debe:

1. `handleCors(req)` al inicio.
2. `verifyCallerAndGetProfile(req)` (lanza si JWT inválido o status≠active).
3. `requireRole(caller, [...])`.
4. Service client con `getServiceClient()`.
5. `writeAuditLog(...)` para acciones materiales y para fallos.
6. Devolver `{ ...corsHeaders, 'Content-Type': 'application/json' }` siempre.

## Datos sensibles

🔴 **Nunca** persistas en Jotai atoms ni en `license_request_drafts.payload`:
- `admin_pwd`
- `credential_apikey`
- `credential_apikey_2`

✅ Sí pueden vivir en estado de componente (memoria, no storage) o en la fila destino tras submit.

## Imports

Usa el alias `@/` siempre:

```ts
import { supabase } from '@/lib/supabase'
import { ROUTES } from '@/constants/routes'
import type { License } from '@/types/license'
```

No imports relativos largos (`../../../lib/...`).

## Tanstack Query

- `staleTime: 30_000` (30s) por default para todas las queries, configurado globalmente en `src/lib/queryClient.ts` — no lo sobreescribas por query salvo razón concreta.
- `refetchOnWindowFocus: false` y las mutaciones no reintentan (`retry: 0`), también configurado ahí.
- Una key por entidad: `['licenses']`, `['license_requests']`.
- Una sub-key para detalle: `['licenses', id]`.
- No invalidar manualmente tras mutación; basta con re-navegar (dado el `staleTime` de 30s, una re-navegación inmediata puede servir data cacheada — no asumas refetch instantáneo).

## Forms

- React Hook Form + Zod resolver.
- Sensitive fields: `type="password"` y `autoComplete="new-password"`.
- Persistencia de scratch en sessionStorage via Jotai (excluyendo sensibles).

## Toasts

```ts
import { toast } from 'sonner'

toast.success('Licencia creada')
toast.error('Error al crear licencia')
```

No mezclar con `alert()` ni con modales custom para mensajes de feedback.

## Tipado

- TypeScript estricto. `any` solo cuando es genuinamente necesario.
- Tipos del dominio en `src/types/`.
- Devolver `Promise<T>` explícito en services.
