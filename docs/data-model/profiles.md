---
sidebar_position: 2
title: profiles
---

# Tabla `profiles`

Sincronizada 1:1 con `auth.users` vía trigger. Almacena el rol y status de cada usuario.

## Schema

```sql
CREATE TABLE profiles (
  id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      text NOT NULL,
  full_name  text NOT NULL DEFAULT '',
  role       text NOT NULL DEFAULT 'seller'
               CHECK (role IN ('seller', 'commercial_manager', 'operations_manager', 'maintainer')),
  status     text NOT NULL DEFAULT 'inactive'
               CHECK (status IN ('inactive', 'active')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role   ON profiles(role);
CREATE INDEX idx_profiles_status ON profiles(status);
```

## Columnas

| Columna | Tipo | Notas |
|---------|------|-------|
| `id` | uuid PK | FK a `auth.users(id)`. Cascade on delete. |
| `email` | text | Snapshot del email al momento de signup. |
| `full_name` | text | Nombre completo, derivado de `raw_user_meta_data.name` o split del email. |
| `role` | text check | Uno de los 4 roles. Default `seller`. |
| `status` | text check | `inactive` por default. Maintainer activa vía edge fn `user-update`. |
| `created_at` | timestamptz | `now()` en insert. |
| `updated_at` | timestamptz | Updated por edge function (sin trigger automático actualmente). |

## Trigger `handle_new_user`

Se dispara cuando Supabase Auth inserta un nuevo registro en `auth.users`:

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles(id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

:::warning Search path explícito
El trigger es `SECURITY DEFINER`. Sin `SET search_path = public, pg_temp` la referencia `profiles` falla a resolver desde el contexto del schema `auth`, causando `Database error saving new user`.
:::

## Helpers RLS

Dos funciones `STABLE SECURITY DEFINER` que se inlinean en las policies:

```sql
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.current_user_status()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT status FROM public.profiles WHERE id = auth.uid() $$;
```

Cada policy las llama en lugar de hacer un subquery directo a `profiles`, porque el query planner las inlinea sin recursión RLS.

## RLS Policies

| Acción | Quién | Restricción |
|--------|-------|-------------|
| `SELECT` | El propio usuario | `id = auth.uid()` |
| `SELECT` | Managers (commercial, ops, maintainer) | `current_user_status() = 'active'` |
| `UPDATE` | Maintainer | `id ≠ auth.uid()` (no puede modificarse a sí mismo) |
| `INSERT` | _nadie_ | Solo trigger (SECURITY DEFINER) y service role |

Detalle: [RLS Policies](./rls-policies.md).

## Mapeo TypeScript

```ts
// src/services/license.service.ts → UserProfile
interface UserProfile {
  id: string
  email: string
  fullName: string
  role: string
  status: string
  createdAt: string
}
```
