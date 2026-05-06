---
sidebar_position: 2
title: Migrations Supabase
---

# Migrations Supabase

## Estructura

`supabase/migrations/` con archivos numerados secuencialmente:

```
001_create_profiles.sql
002_create_licenses.sql
003_create_license_requests.sql
004_create_audit_log.sql
005_rls_policies.sql
006_license_request_drafts.sql
007_add_boxes_workflow.sql
008_signup_and_user_mgmt.sql
009_profiles_managers_read_all.sql
```

Cada migration es **idempotente** (`IF NOT EXISTS`, `IF EXISTS`).

## Aplicar a un proyecto Supabase

### Linkear el proyecto local

```bash
supabase link --project-ref <ref>
```

### Push migrations

```bash
supabase db push
```

Aplica todas las migrations pendientes en orden.

### Reset (DEV only)

```bash
supabase db reset
```

⚠️ Borra toda la data local y re-aplica migrations desde cero. **Nunca** correr contra producción.

## Crear una nueva migration

### Manual

```bash
touch supabase/migrations/010_<descripcion>.sql
```

Editar el archivo con DDL idempotente. Aplicar:

```bash
supabase db push
```

### Vía Studio

1. Hacer cambios desde Supabase Studio.
2. `supabase db diff -f 010_<descripcion>` genera el SQL.
3. Revisar y commitear.

## Convenciones

- Nombrado: `NNN_descripcion_corta.sql` (snake_case).
- **Inglés** en todo el contenido (tablas, columnas, comments).
- Comments arriba explicando el cambio:

```sql
-- Migration 010: Add column X to license for Y reason

ALTER TABLE licenses ADD COLUMN IF NOT EXISTS x text;
```

- Idempotencia obligatoria.

## Rollback

No hay rollback automático. Si necesitas revertir:

1. Crear migration nueva que **deshaga** los cambios.
2. Nunca borrar una migration ya commiteada.

Ejemplo:

```sql
-- Migration 011: Revert column X added in 010 (no longer needed)
ALTER TABLE licenses DROP COLUMN IF EXISTS x;
```

## Validar antes de production push

```bash
# Reset local + aplicar migrations en clean Postgres
supabase db reset

# Probar manualmente con tu app
npm run dev

# Si OK, push a producción
supabase link --project-ref <prod-ref>
supabase db push
```

## Cosas que NUNCA debes hacer

- ❌ Editar una migration ya aplicada en producción.
- ❌ Borrar / renumerar migrations.
- ❌ `DROP TABLE` o `DELETE FROM` sin `IF EXISTS` y consideración cuidadosa.
- ❌ Modificar `auth.users` directamente desde una migration (usa la admin API o triggers).
- ❌ Dejar policies sin `WITH CHECK` en UPDATEs sensibles.

## Verificar policies actuales

```sql
SELECT tablename, policyname, cmd, qual::text, with_check::text
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;
```

## Verificar triggers

```sql
SELECT tgname, tgrelid::regclass, tgtype, tgenabled
FROM pg_trigger
WHERE tgname NOT LIKE 'pg_%' AND tgname NOT LIKE 'RI_%'
ORDER BY tgrelid::regclass;
```

## Lecturas relacionadas

- [Modelo de datos](../data-model/overview.md)
- [RLS Policies](../data-model/rls-policies.md)
