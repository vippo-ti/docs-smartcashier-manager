---
sidebar_position: 6
title: Environment split (QA / Prod)
---

# Environment split (QA / Prod)

Un único proyecto Supabase sirve **tanto** al frontend de QA (`qa.*`) **como** al de Producción (`*`). No hay un proyecto Supabase por ambiente — el aislamiento entre QA y Prod es una responsabilidad de la capa de aplicación (edge functions), no de la infraestructura.

## Por qué un solo proyecto

Tener un solo proyecto Supabase simplifica el mantenimiento de migraciones, RLS y edge functions (una sola fuente de verdad de schema), a costa de que el aislamiento entre ambientes deja de ser gratis — hay que modelarlo explícitamente en cada tabla y cada función.

## El header `x-environment`

Cada build de la SPA se compila con `VITE_ENVIRONMENT=qa|prod` (`pnpm build:qa` / `pnpm build:prod`, ver `src/config/env.ts`), que queda baked en el bundle como `env.ENVIRONMENT`.

Toda llamada a una edge function pasa por `invokeEdge()` en [`src/lib/supabase.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/lib/supabase.ts), que inyecta el header en cada invocación:

```ts
export function invokeEdge<T = unknown>(
  fn: string,
  options: FunctionInvokeOptions = {}
): ReturnType<typeof supabase.functions.invoke<T>> {
  const headers = {
    ...(options.headers ?? {}),
    "x-environment": env.ENVIRONMENT,
  };
  return supabase.functions.invoke<T>(fn, { ...options, headers });
}
```

Ningún código de servicio debe llamar a `supabase.functions.invoke` directamente — siempre vía `invokeEdge()`, para no olvidar el header.

### Lectura del header en la edge function

`supabase/functions/_shared/auth.ts` expone `readEnvironment(req)`:

```ts
export type AppEnvironment = "qa" | "prod";

export function readEnvironment(req: Request): AppEnvironment {
  const raw = req.headers.get("x-environment")?.toLowerCase().trim();
  if (raw !== "qa" && raw !== "prod") {
    throw new Error("Missing or invalid 'x-environment' header (expected 'qa' or 'prod')");
  }
  return raw;
}
```

El header es la **única** fuente de verdad del ambiente dentro de una edge function — nunca se infiere del body, porque algunos flujos pasan input arbitrario del usuario ahí. Toda edge function nueva que haga trabajo sensible al ambiente (leer/escribir filas, elegir upstream de AWS) debe llamar `readEnvironment(req)` antes de hacer cualquier otra cosa.

## La columna `environment`

La migración [`021_environment_split.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/021_environment_split.sql) agrega `environment text NOT NULL DEFAULT 'qa' CHECK (environment IN ('qa', 'prod'))` a las tablas del dominio core: `licenses`, `license_requests`, `license_request_drafts`, `admin_change_requests`. `audit_log` la tiene, pero **nullable** — los endpoints anónimos de auth (reset de password, magic-link) no tienen contexto de ambiente.

Esta migración estableció la convención que toda tabla nueva "de dominio" (tocada por el frontend y potencialmente distinta entre QA y Prod) debe seguir: agregar `environment` y un índice sobre ella.

También cambió la unicidad de `cv_merchant` en `licenses`: antes de la 021 era global (migración 014); ahora es `(cv_merchant, environment)` — el mismo comercio ViPPO puede existir de forma independiente en el universo AWS QA y en el universo AWS Prod.

```sql
DROP INDEX IF EXISTS licenses_cv_merchant_uidx;

CREATE UNIQUE INDEX IF NOT EXISTS licenses_cv_merchant_environment_uidx
  ON public.licenses (cv_merchant, environment);
```

## Excepción: tablas `qa_*`

Las tablas de la Matriz de pruebas QA (`qa_products`, `qa_banks`, `qa_template_tests`, `qa_deployments`, `qa_deployment_tests`, `qa_test_executions`, `qa_test_evidence` — migración `022`) **no** tienen columna `environment`. Es una excepción deliberada, no un olvido:

Un mismo `qa_deployment` (un lote de control de cambios / batch de pruebas) cubre la tarea de **probar tanto QA como Prod** — no representa datos que "pertenecen" a un ambiente. Solo `qa_test_executions.environment` es por-fila: cada ejecución individual de un test dentro del deployment registra en qué ambiente se ejecutó (`qa` o `prod`), porque el mismo test template puede correrse contra ambos.

Si se le hubiera puesto `environment` al `qa_deployment` completo, habría sido necesario duplicar el deployment entero por ambiente — rompiendo el propósito del feature (un solo control de cambios cubre ambos).

## El edge function como trust boundary

Dentro de cada edge function que toca datos con `environment`, el patrón es:

1. `const callerEnv = readEnvironment(req)`.
2. Si la función lee una fila existente por id (`license_id`, `request_id`, etc.), asertar `row.environment === callerEnv` — devolver `409` si no coincide. Implementado inline en las funciones de licencias/requests, y centralizado en `loadApprovableRequest(svc, requestId, expectedChangeType, callerEnv)` (`supabase/functions/_shared/admin-change-request.ts`) para `admin_change_requests`.
3. Estampar `environment: callerEnv` en **todo** insert/upsert y en cada llamada a `writeAuditLog(...)`.
4. Para `licenses-sync`, el `upsert` usa `onConflict: 'cv_merchant,environment'` — el mismo `cv_merchant` puede existir en paralelo en QA y en Prod sin pisarse.

Como defensa en profundidad, los servicios del frontend (`src/services/*.ts`) **además** filtran `.eq('environment', env.ENVIRONMENT)` en sus lecturas. Pero esto es un extra, no el mecanismo real de aislamiento.

### RLS no aplica el aislamiento por ambiente

Esto es intencional, no un descuido: RLS policies usan `current_user_role()` / `current_user_status()` resueltos desde `auth.uid()`, pero **no** hay ninguna policy que compare `environment` contra un claim del JWT — porque no existe tal claim (un mismo usuario autenticado del lado de `auth.users` puede, en teoría, ser el mismo para ambos frontends). Intentar modelar el aislamiento por ambiente en RLS sería frágil dado que Supabase JS + PostgREST + `auth.users` compartido no exponen el ambiente como parte de la sesión.

**La edge function es el único trust boundary real para el aislamiento QA/Prod.** Si algún día se agrega un nuevo camino de escritura que bypasee las edge functions (por ejemplo, un insert directo desde el cliente vía RLS), ese camino no tendrá aislamiento por ambiente garantizado — hay que evaluarlo caso por caso, no asumir que RLS lo cubre.

## Secrets por par (`_QA` / `_PROD`)

Cada URL de upstream de AWS ViPPO es un **par** de secrets de Supabase, no uno solo. Convención de nombre: `${BASE_NAME}_QA` y `${BASE_NAME}_PROD`. `envSecret()` en `_shared/auth.ts` resuelve el nombre según el ambiente del caller y falla ruidosamente si falta:

```ts
export function envSecret(baseName: string, env: AppEnvironment): string {
  const key = `${baseName}_${env.toUpperCase()}`;
  const value = Deno.env.get(key);
  if (!value) throw new Error(`Missing edge secret: ${key}`);
  return value;
}
```

Ejemplo: la función `license-set-status` usa `envSecret('VIPPO_LICENSE_STATUS_URL', callerEnv)`, que resuelve a `VIPPO_LICENSE_STATUS_URL_QA` o `VIPPO_LICENSE_STATUS_URL_PROD` según el header `x-environment` del request. Ambos secrets deben existir en Supabase — no hay fallback silencioso a uno solo; una falta de configuración se manifiesta como error 500 en el primer request al ambiente que falta, no como un uso accidental del secret equivocado.

El mismo patrón de par aplica a las URLs de frontend usadas en emails (`APP_BASE_URL_QA` / `APP_BASE_URL_PROD`, vía `appBaseUrl(env)` en `_shared/email.ts`) y a `SMARTCASHIER_URL_QA` / `_PROD`. Ver la tabla completa de secrets en el `CLAUDE.md` del repo (sección "Edge function secrets") — no se duplica aquí para no desincronizarse.

Secrets que **no** son pares porque son brand-wide o de infraestructura compartida: `VIPPO_API_KEY` (auth compartida hacia ViPPO), `SES_AWS_REGION` / `SES_AWS_ACCESS_KEY_ID` / `SES_AWS_SECRET_ACCESS_KEY` / `SES_FROM`, `APP_SUPPORT_EMAIL`, `APP_SUPPORT_NAME`, `EMAIL_LOGO_URL`.

## Resumen mental

| Pregunta | Respuesta |
|----------|-----------|
| ¿Cuántos proyectos Supabase hay? | Uno solo, compartido por QA y Prod. |
| ¿Quién decide el ambiente de un request? | El header `x-environment`, inyectado por `invokeEdge()` a partir de `VITE_ENVIRONMENT` baked at build time. |
| ¿Dónde se aplica el aislamiento real? | En la edge function (`readEnvironment` + asserts + stamping), no en RLS. |
| ¿Todas las tablas tienen `environment`? | Las de dominio "core" sí (desde la migración 021); las `qa_*` deliberadamente no, salvo `qa_test_executions` (per-row). |
| ¿Cómo se configuran los secrets de AWS ViPPO? | En pares `_QA` / `_PROD` por cada URL base, resueltos con `envSecret()`. |

## Ver también

- [Visión general](./overview.md)
- [Flujo de auth](./auth-flow.md)
- [Stack tecnológico](./tech-stack.md)
