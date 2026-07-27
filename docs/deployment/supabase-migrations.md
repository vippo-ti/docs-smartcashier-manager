---
sidebar_position: 2
title: Migrations Supabase
---

# Migrations Supabase

## Estructura

`supabase/migrations/` con archivos numerados secuencialmente. A la fecha van hasta la **049**, arrancando en:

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
010_restrict_seller_license_reads.sql
...
```

Algunas adiciones mayores en el camino hasta la 049:

- **`021_environment_split.sql`** — introduce la columna `environment` (`qa`/`prod`) en `licenses`, `license_requests`, `admin_change_requests`, `license_request_drafts` y cambia el unique index de `licenses` a `(cv_merchant, environment)`. Es la base del modelo multi-entorno descrito en [Arquitectura · Environment split](../architecture/overview.md). Ver `docs/QA-SETUP.md` y `docs/PROD-SETUP.md` (en el repo de la app, no en este sitio) para el checklist operativo completo de este cutover.
- **`022_qa_test_matrix.sql`** — tablas `qa_products` / `qa_banks` / `qa_template_tests` / `qa_deployments` / `qa_deployment_tests` / `qa_test_executions` / `qa_test_evidence` para la matriz de pruebas QA (control de cambios, solo `maintainer`).
- **`037` en adelante** — sistema de feedback (`037_feedback_system.sql`, extendido/reescrito en `038`–`041`: tipos, schema escalable, workflow, tipos de notificación).
- **`042_security_hardening.sql`** / **`043_fix_recursion_current_user_helpers.sql`** — endurecimiento de RLS y corrección de recursión en los helpers `current_user_role()` / `current_user_status()`.
- **`046_scheduled_reports.sql`** — soporte para reportes programados (cron), acompañado de `048`/`049` con fixes al manejo de pause/resume del cron.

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
touch supabase/migrations/050_<descripcion>.sql
```

(usa el siguiente número disponible — verifica el último con `ls supabase/migrations/ | sort -V | tail -1`, ojo que hay dos archivos `047_*` en el historial por un choque de numeración pasado; no lo repitas).

Editar el archivo con DDL idempotente. Aplicar:

```bash
supabase db push
```

### Vía Studio

1. Hacer cambios desde Supabase Studio.
2. `supabase db diff -f 050_<descripcion>` genera el SQL.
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
-- Migration 051: Revert column X added in 050 (no longer needed)
ALTER TABLE licenses DROP COLUMN IF EXISTS x;
```

## Validar antes de push

⚠️ **Un solo proyecto Supabase sirve tanto QA (`qa.*`) como Prod (`*`)** — no hay un "proyecto prod" separado al que hacer `supabase link --project-ref <prod-ref>`. Las migrations se aplican **una sola vez** al proyecto compartido; el aislamiento QA/Prod vive en la columna `environment` por fila (migration `021`) y en el trust boundary de las edge functions, no en tener dos bases de datos. Ver `docs/QA-SETUP.md` y `docs/PROD-SETUP.md` en el repo de la app para el playbook operativo completo.

```bash
# Reset local + aplicar migrations en clean Postgres
supabase db reset

# Probar manualmente con tu app
pnpm dev

# Si OK, push al proyecto Supabase compartido
supabase link --project-ref <ref>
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
