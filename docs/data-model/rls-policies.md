---
sidebar_position: 7
title: RLS Policies
---

# Row Level Security

Las políticas RLS son **el control de acceso real** del sistema. El frontend envía consultas con el JWT del usuario; Postgres aplica las policies según `auth.uid()`, `current_user_role()` y `current_user_status()`.

## Funciones helper

```sql
CREATE FUNCTION public.current_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid() $$;

CREATE FUNCTION public.current_user_status()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT status FROM public.profiles WHERE id = auth.uid() $$;
```

`STABLE` permite al planner inlinearlas. `SECURITY DEFINER` + `SET search_path` evita problemas de resolución entre el schema `auth` y `public`.

## Matriz por tabla y rol

### `profiles`

| Acción | seller | commercial | operations | maintainer |
|--------|:------:|:----------:|:----------:|:----------:|
| SELECT propio | ✅ | ✅ | ✅ | ✅ |
| SELECT todos | — | ✅ | ✅ | ✅ |
| INSERT | — | — | — | — _(solo trigger)_ |
| UPDATE | — | — | — | ✅ _(salvo el propio)_ |

### `license_requests`

| Acción | seller | commercial | operations | maintainer |
|--------|:------:|:----------:|:----------:|:----------:|
| SELECT propio | ✅ | ✅ | ✅ | ✅ |
| SELECT todos | — | ✅ | ✅ | ✅ |
| INSERT | ✅ _(propio, pending_review)_ | — | ✅ _(bypass)_ | ✅ _(bypass)_ |
| UPDATE pending_review→pending_approval/rejected | — | ✅ | — | ✅ |
| UPDATE pending_approval→approved/rejected | — | — | ✅ | ✅ |
| UPDATE cualquier otro | — | — | — | ✅ |

### `licenses`

| Acción | seller | commercial | operations | maintainer |
|--------|:------:|:----------:|:----------:|:----------:|
| SELECT | ✅ | ✅ | ✅ | ✅ |
| INSERT | — | — | — | — _(solo service role)_ |
| UPDATE | — | — | ✅ | ✅ |
| DELETE | — | — | — | — |

### `license_request_drafts`

| Acción | Creador | Maintainer | Otros |
|--------|:-------:|:----------:|:-----:|
| SELECT | ✅ | ✅ | — |
| INSERT | ✅ | _(no aplica)_ | — |
| UPDATE | ✅ | — | — |
| DELETE | ✅ | ✅ | — |

### `audit_log`

| Acción | Propietario del entry | Operations | Maintainer | Otros |
|--------|:--------------------:|:----------:|:----------:|:-----:|
| SELECT propio | ✅ | ✅ | ✅ | — |
| SELECT todos | — | — | ✅ | — |
| INSERT / UPDATE / DELETE | — | — | — | — _(solo service role)_ |

:::note Migración 018
`operations_manager` **ya no** tiene SELECT-all sobre `audit_log` — solo conserva sus propias entradas vía `audit_log: read own` (columna "SELECT propio"). La policy `audit_log: ops+ read all` fue eliminada por [`018_audit_log_maintainer_only.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/018_audit_log_maintainer_only.sql) y reemplazada por `audit_log: maintainer read all` (solo `maintainer`). Ver también [audit_log](./audit-log.md#rls-policies).
:::

## Patrón "active status check"

Todas las policies (excepto `profiles: read own`) exigen `current_user_status() = 'active'`. Esto significa que **desactivar a un usuario se aplica de inmediato** vía RLS — no hace falta invalidar su JWT. Su próximo request a Postgres lo rechaza.

## Patrón "deny direct insert"

Para `profiles`, además de no tener una policy de INSERT permisiva, hay una policy explícita que **deniega** `INSERT` desde rol `authenticated`:

```sql
CREATE POLICY "profiles: deny direct insert"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (false);
```

Defense-in-depth contra fugas de policies futuras.

## Lectura recomendada

- Migration source: [`005_rls_policies.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/005_rls_policies.sql)
- Refinements: [`008_signup_and_user_mgmt.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/008_signup_and_user_mgmt.sql)
- Manager read-all on profiles: [`009_profiles_managers_read_all.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/009_profiles_managers_read_all.sql)
- `audit_log` restringido a maintainer-only read-all: [`018_audit_log_maintainer_only.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/018_audit_log_maintainer_only.sql)
- Hotfix de recursión en `current_user_role()` / `current_user_status()`: [`043_fix_recursion_current_user_helpers.sql`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/migrations/043_fix_recursion_current_user_helpers.sql)
