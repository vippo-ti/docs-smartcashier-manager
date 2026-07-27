---
sidebar_position: 8
title: Matriz de pruebas QA
---

# Matriz de pruebas QA (`qa_*`)

Control de cambios para el testing manual de SmartCashier: qué se prueba (plantilla), qué se probó en un despliegue concreto (snapshot), y el resultado por ambiente/escenario. **Maintainer-only** de punta a punta — no hay acceso de seller/commercial/operations a ninguna de estas 7 tablas.

Origen: migración `022_qa_test_matrix.sql`. Spec de diseño: `docs/superpowers/specs/2026-06-12-qa-test-matrix-design.md`.

:::info Excepción deliberada al env split
Ninguna tabla `qa_*` tiene columna `environment` (a diferencia de `licenses`/`license_requests`/etc. desde la migración 021). Un mismo `qa_deployments` cubre el testing de **ambos** ambientes — el ambiente es un atributo por **ejecución** (`qa_test_executions.environment`), no del despliegue.
:::

## Modelo de datos

```mermaid
erDiagram
    qa_products ||--o{ qa_banks : "product_id"
    qa_products ||--o{ qa_template_tests : "product_id (plantilla)"
    qa_products ||--o{ qa_deployments : "product_id"
    qa_deployments ||--o{ qa_deployment_tests : "deployment_id (snapshot)"
    qa_template_tests ||--o{ qa_deployment_tests : "template_test_id"
    qa_banks ||--o{ qa_deployment_tests : "bank_id (bank_scoped)"
    qa_deployment_tests ||--o{ qa_test_executions : "deployment_test_id"
    qa_test_executions ||--o{ qa_test_evidence : "execution_id"
```

Flujo: `qa_products` / `qa_banks` / `qa_template_tests` son la **plantilla** (persistente, editable). Crear un `qa_deployments` **instancia una copia** (`qa_deployment_tests`) de la plantilla vigente al momento de creación — cambios posteriores a la plantilla no afectan despliegues ya creados. Cada `qa_deployment_tests` se prueba en 1–4 celdas `qa_test_executions` (ambiente × escenario). Cada ejecución puede adjuntar evidencia (`qa_test_evidence`, Storage).

## Tablas

### `qa_products`

```sql
CREATE TABLE IF NOT EXISTS qa_products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL UNIQUE,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
```

Producto bajo prueba. Seed único: `'SmartCashier'`.

### `qa_banks`

```sql
CREATE TABLE IF NOT EXISTS qa_banks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES qa_products(id) ON DELETE CASCADE,
  code        text NOT NULL,
  name        text NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, code)
);
```

Bancos integradores vigentes para el producto. Seed inicial (4 bancos): `0102` Banco de Venezuela, `0114` Bancaribe, `0134` Banesco, `0138` Banco Plaza.

:::tip Agregar un banco es solo un INSERT
Un `qa_template_tests` con `bank_scoped = true` y `bank_codes = NULL` aplica a **todos los bancos activos** del producto. Agregar una fila nueva en `qa_banks` (`active = true`) hace que el próximo `qa_deployments` creado ya incluya ese banco en la expansión — sin tocar la plantilla de tests.
:::

### `qa_template_tests`

```sql
CREATE TABLE IF NOT EXISTS qa_template_tests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id            uuid NOT NULL REFERENCES qa_products(id) ON DELETE CASCADE,
  category              text NOT NULL,
  title                 text NOT NULL,
  steps                 text,
  expected_success      text,
  expected_error        text,
  scenarios             text NOT NULL DEFAULT 'both'
                        CHECK (scenarios IN ('both', 'success_only', 'error_only')),
  bank_scoped           boolean NOT NULL DEFAULT false,
  -- null + bank_scoped ⇒ applies to every active bank of the product
  bank_codes            text[],
  display_order         integer NOT NULL DEFAULT 0,
  active                boolean NOT NULL DEFAULT true,
  created_by            uuid REFERENCES profiles(id),
  origin_deployment_id  uuid,
  created_at            timestamptz NOT NULL DEFAULT now()
);
```

| Columna | Notas |
|---------|-------|
| `category` / `title` | Agrupación en la UI (ej. "Autenticación", "Cobro C2P", "Biopago BDV"). |
| `steps` / `expected_success` / `expected_error` | Guion de la prueba manual y resultados esperados por escenario. |
| `scenarios` | `both` \| `success_only` \| `error_only` — qué celdas de `qa_test_executions` se generan al instanciar. |
| `bank_scoped` + `bank_codes` | Si `true`: se expande a **una fila por banco** al crear el deployment. `bank_codes = NULL` ⇒ todos los bancos activos del producto; un array explícito restringe a esos códigos (ej. `ARRAY['0114','0134','0138']` para Cobro C2P, que no aplica a BDV). |
| `origin_deployment_id` | Si el test se promovió desde un test dinámico de un deployment (`promote_to_template`, ver abajo), referencia el deployment de origen. |

Seed inicial: 44 tests de plantilla cubriendo Autenticación, Home, Cobro C2P, Biopago BDV, Vuelto, Validación P2C, Pago con Tarjeta, Consulta de Operaciones, Usuarios, Opciones y Transversal (`022_qa_test_matrix.sql`, sección 4).

### `qa_deployments`

```sql
CREATE TABLE IF NOT EXISTS qa_deployments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      uuid NOT NULL REFERENCES qa_products(id),
  name            text NOT NULL,
  version         text,
  description     text,
  status          text NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'in_progress', 'closed')),
  created_by      uuid REFERENCES profiles(id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  closed_by       uuid REFERENCES profiles(id),
  closed_at       timestamptz,
  reopened_reason text
);
```

`status`: `draft` → `in_progress` → `closed`. `reopened_reason` se llena cuando un deployment `closed` se reabre (queda de nuevo en `in_progress`).

:::warning `closed` solo lo escribe la edge function
Las policies de cliente bloquean `UPDATE` sobre filas con `status = 'closed'` (`qa_deployments: maintainer update open` exige `status <> 'closed'` tanto en `USING` como en `WITH CHECK`). La transición a `closed` (y el reopen) es exclusiva de la edge function `qa-deployment-lifecycle`, que corre con service role, valida que todas las ejecuciones estén completas, promueve los tests dinámicos marcados `promote_to_template` a la plantilla, y audita.
:::

### `qa_deployment_tests`

```sql
CREATE TABLE IF NOT EXISTS qa_deployment_tests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_id         uuid NOT NULL REFERENCES qa_deployments(id) ON DELETE CASCADE,
  template_test_id      uuid REFERENCES qa_template_tests(id) ON DELETE SET NULL,
  category              text NOT NULL,
  title                 text NOT NULL,
  steps                 text,
  expected_success      text,
  expected_error        text,
  scenarios             text NOT NULL DEFAULT 'both'
                        CHECK (scenarios IN ('both', 'success_only', 'error_only')),
  bank_id               uuid REFERENCES qa_banks(id),
  is_dynamic            boolean NOT NULL DEFAULT false,
  promote_to_template   boolean NOT NULL DEFAULT false,
  display_order         integer NOT NULL DEFAULT 0,
  created_at            timestamptz NOT NULL DEFAULT now()
);
```

Snapshot instanciado de la plantilla al crear el deployment (`createQaDeployment` en `src/services/qa.service.ts`). Cada fila `bank_scoped` de la plantilla se expande a **N filas** (una por `bank_id`). `is_dynamic = true` marca tests agregados manualmente durante el ciclo (no venían de la plantilla); si además `promote_to_template = true`, el cierre del deployment los agrega a `qa_template_tests` para futuros despliegues.

### `qa_test_executions`

```sql
CREATE TABLE IF NOT EXISTS qa_test_executions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deployment_test_id  uuid NOT NULL REFERENCES qa_deployment_tests(id) ON DELETE CASCADE,
  environment         text NOT NULL CHECK (environment IN ('qa', 'prod')),
  scenario            text NOT NULL CHECK (scenario IN ('success', 'error')),
  status              text NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'passed', 'needs_fix', 'repeat')),
  comments            text,
  request_payload     text,
  response_payload    text,
  executed_by         uuid REFERENCES profiles(id),
  executed_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (deployment_test_id, environment, scenario)
);
```

La celda atómica de la matriz: **un test × un ambiente × un escenario**. `scenarios` del test padre determina cuántas filas se generan (`both` → 2 filas por ambiente: `success` + `error`; `success_only`/`error_only` → 1). `status`: `pending` → `passed` \| `needs_fix` \| `repeat`. Es la **única** tabla del cluster con columna `environment` (por diseño — ver nota arriba).

### `qa_test_evidence`

```sql
CREATE TABLE IF NOT EXISTS qa_test_evidence (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  execution_id  uuid NOT NULL REFERENCES qa_test_executions(id) ON DELETE CASCADE,
  storage_path  text NOT NULL,
  filename      text NOT NULL,
  kind          text NOT NULL DEFAULT 'screenshot'
                CHECK (kind IN ('screenshot', 'attachment')),
  uploaded_by   uuid REFERENCES profiles(id),
  created_at    timestamptz NOT NULL DEFAULT now()
);
```

Capturas/adjuntos por ejecución, guardados en el bucket privado `qa-evidence` (ver abajo). `storage_path` es la key del objeto; el cliente resuelve URLs firmadas para verlas (el bucket no es público).

## Storage: bucket `qa-evidence`

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('qa-evidence', 'qa-evidence', false)
ON CONFLICT (id) DO NOTHING;
```

Bucket **privado**. Solo `maintainer` activo tiene SELECT/INSERT/DELETE sobre `storage.objects` filtrado por `bucket_id = 'qa-evidence'` — el frontend debe pedir signed URLs para mostrar las imágenes, nunca URLs públicas.

## RLS Policies

Todas las 7 tablas tienen RLS habilitado con el mismo predicado base: `current_user_role() = 'maintainer' AND current_user_status() = 'active'`. No hay policies para ningún otro rol — seller/commercial/operations no tienen ni SELECT.

| Tabla | SELECT | INSERT / UPDATE / DELETE |
|-------|--------|---------------------------|
| `qa_products`, `qa_banks`, `qa_template_tests` | maintainer | maintainer (`FOR ALL`, sin restricción de estado) |
| `qa_deployments` | maintainer | INSERT: solo `status IN ('draft','in_progress')`. UPDATE: solo si `status <> 'closed'`. DELETE: solo `status = 'draft'` |
| `qa_deployment_tests`, `qa_test_executions`, `qa_test_evidence` | maintainer | INSERT/UPDATE/DELETE: requieren que el `qa_deployments` padre (vía join) tenga `status <> 'closed'` |

El patrón "child tables: full access while the parent deployment is open" se implementa con un `EXISTS` que sube hasta `qa_deployments` en cada policy de escritura — así un deployment cerrado queda de facto **read-only** en cascada para tests, ejecuciones y evidencia, sin necesidad de bloquear cada tabla individualmente por su cuenta.

## Reporte PDF

El reporte de un deployment se genera **client-side** con `@react-pdf/renderer`, importado de forma lazy en `src/components/qa/qaReport.tsx` para no inflar el chunk principal del bundle.

## Mapeo TypeScript

```ts
// src/types/qa.ts
export type QaScenarios = "both" | "success_only" | "error_only";
export type QaScenario = "success" | "error";
export type QaExecutionEnvironment = "qa" | "prod";
export type QaExecutionStatus = "pending" | "passed" | "needs_fix" | "repeat";
export type QaDeploymentStatus = "draft" | "in_progress" | "closed";
export type QaEvidenceKind = "screenshot" | "attachment";

export interface QaProduct { /* ... */ }
export interface QaBank { /* ... */ }
export interface QaTemplateTest { /* ... */ }
export interface QaDeployment { /* ... */ }
export interface QaDeploymentTest { /* ... */ }
export interface QaTestExecution { /* ... */ }
export interface QaTestEvidence { /* ... */ }
export interface QaDeploymentDetail { /* ... */ }  // agregado: deployment + tests + executions + evidence
export interface QaIncompleteItem { /* ... */ }     // usado por el edge function al validar el cierre
```

`createQaDeployment` (expansión de plantilla → snapshot) vive en [`qa.service.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/qa.service.ts).
