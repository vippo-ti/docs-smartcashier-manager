---
sidebar_position: 4
title: Debugging
---

# Debugging

Herramientas y técnicas para diagnosticar problemas.

## Frontend

### React Query Devtools

En development, hay un overlay con todas las queries activas. Útil para:
- Ver qué keys están cacheadas.
- Forzar refetch manual.
- Inspeccionar último error.

### React DevTools

- **Components tab**: inspeccionar props/state.
- **Profiler tab**: medir renders innecesarios.

### Network tab

- `*.supabase.co/rest/v1/...` → queries Postgres.
- `*.supabase.co/auth/v1/...` → auth.
- `*.supabase.co/functions/v1/...` → edge functions.

Si una query falla, revisa el body de respuesta — Supabase devuelve mensajes RLS claros.

### LocalStorage / SessionStorage

```js
// Consola
Object.entries(localStorage).filter(([k]) => k.startsWith('vippo_'))
Object.entries(sessionStorage).filter(([k]) => k.startsWith('vippo:'))
```

- `vippo_auth_session`, `vippo_auth_users`: mock auth.
- `vippo:scratch:*`: form drafts.
- `sb-<ref>-auth-token`: Supabase real session.

## Backend

### Supabase Logs

Studio → Logs → Postgres / Auth / Functions.

```bash
supabase functions logs license-register-activate --tail
```

### Audit log

Para investigar incidentes vía SQL:

```sql
-- Última actividad de un usuario
SELECT * FROM audit_log
WHERE user_id = '<uuid>'
ORDER BY created_at DESC LIMIT 50;

-- Todos los fallos de edge functions del día
SELECT * FROM audit_log
WHERE action LIKE '%.failed'
  AND created_at > now() - interval '24 hours'
ORDER BY created_at DESC;

-- Detalle de una solicitud específica
SELECT * FROM audit_log
WHERE entity_type = 'license_request' AND entity_id = '<uuid>'
ORDER BY created_at;
```

### RLS denials

Si una query devuelve filas inesperadamente vacías, casi siempre es RLS. Verifica:

```sql
-- Como service role en Studio:
SELECT id, role, status FROM profiles WHERE id = '<user-uuid>';
```

Si `status='inactive'`, todas las policies bloquean.

```sql
-- Verifica las policies activas:
SELECT * FROM pg_policies WHERE tablename = 'license_requests';
```

### Trigger no se dispara en signup

Si signup da `Database error saving new user`, casi seguro es el `search_path` del trigger:

```sql
SELECT proname, prosrc, prosecdef, proconfig FROM pg_proc WHERE proname='handle_new_user';
```

`proconfig` debe incluir `search_path=public,pg_temp`. Si no, reaplicar migration 008.

## Edge function errors

### Stack trace

Los errores de edge functions aparecen en `supabase functions logs`. Busca:

```
Error: <mensaje>
    at file:///deno/<file>.ts:<line>:<col>
```

### CORS

Si fetch en frontend falla con CORS, verifica que `_shared/cors.ts` esté importado y `handleCors(req)` se llame primero.

### API ViPPO no responde

Verifica secrets:

```bash
supabase secrets list
```

Debe incluir los secrets que usa la función que estés depurando. No existe un `VIPPO_API_BASE_URL` único — cada endpoint upstream tiene su propio par de variables con sufijo `_QA`/`_PROD` (p.ej. `VIPPO_LICENSE_CREATE_URL_QA`, `VIPPO_LICENSE_CREATE_URL_PROD`). Consulta la sección «Edge function secrets» del `CLAUDE.md` del repo para la lista completa.

Test manual:

```bash
curl -H "x-api-key: <key>" https://api.vippo.example/healthz
```

## Common gotchas

### "User is null after refresh"

Probablemente Supabase auth restauró sesión async pero el componente ya renderizó null. Verifica que estás esperando `isLoading: false` antes de redirigir.

### "Mutation succeeded but UI didn't update"

Tanstack Query con `staleTime: 0` debería refetch al re-navegar. Si no, verifica que la query key sea exactamente la misma (incluye sub-keys).

### "Edge function returns 200 but no audit entry"

Verifica que tu edge function no esté throwing antes de `writeAuditLog()`. Si hay error en API ViPPO, el `audit *.failed` SÍ se escribe — es solo en éxito a medias donde puede faltar.
