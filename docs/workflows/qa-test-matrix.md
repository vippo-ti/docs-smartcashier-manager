---
sidebar_position: 8
title: Matriz de pruebas QA
---

# Workflow · Matriz de pruebas QA (control de cambios)

Control de cambios manual para el testing de SmartCashier antes/después de cada despliegue. **Maintainer-only** de punta a punta: la ruta `/qa`, `/qa/plantilla` y `/qa/:id` están gateadas con `ProtectedRoute allowedRoles={['maintainer']}`, y las 7 tablas `qa_*` (migración `022_qa_test_matrix.sql`) tienen RLS que exige `current_user_role() = 'maintainer'` en cada policy. Ningún otro rol ve esta sección del dashboard.

A diferencia del resto del sistema, las tablas `qa_*` **no tienen columna `environment`** (excepción deliberada a la convención de la migración `021_environment_split.sql`): un mismo control de cambios cubre el testing en QA y en Prod a la vez — el ambiente es un atributo por **ejecución** (`qa_test_executions.environment`), no del despliegue completo.

## Modelo de datos

```mermaid
flowchart LR
    P[qa_products] --> B[qa_banks]
    P --> TT[qa_template_tests<br/>plantilla]
    P --> D[qa_deployments<br/>control de cambios]
    D --> DT[qa_deployment_tests<br/>snapshot instanciado]
    TT -.template_test_id.-> DT
    DT --> E[qa_test_executions<br/>celda ambiente × escenario]
    E --> EV[qa_test_evidence<br/>Storage qa-evidence]
```

- **`qa_products`** — hoy solo "SmartCashier" (seed de la migración `022`).
- **`qa_banks`** — bancos integradores por producto (`0102` BDV, `0114` Bancaribe, `0134` Banesco, `0138` Banco Plaza en el seed inicial).
- **`qa_template_tests`** — la plantilla "viva" de qué se debe probar: `category`, `title`, `steps`, `expected_success`/`expected_error`, `scenarios` (`both` | `success_only` | `error_only`), y `bank_scoped` + `bank_codes` para pruebas que varían por banco.
- **`qa_deployments`** — un control de cambios concreto (`status`: `draft` → `in_progress` → `closed`).
- **`qa_deployment_tests`** — snapshot de la plantilla al momento de crear el deployment, más pruebas dinámicas agregadas ad-hoc durante el testing (`is_dynamic`).
- **`qa_test_executions`** — el resultado de una prueba en una combinación `(environment, scenario)`, único por `(deployment_test_id, environment, scenario)`.
- **`qa_test_evidence`** — capturas/adjuntos subidos al bucket privado `qa-evidence`, ligados a una ejecución.

## Diagrama de flujo

```mermaid
flowchart TD
    a[Maintainer crea deployment] --> b[createQaDeployment<br/>snapshot de la plantilla]
    b --> c{Test bank_scoped?}
    c -->|sí, bank_codes=null| d[expande a 1 fila<br/>por cada banco activo]
    c -->|sí, bank_codes=[...]| e[expande solo a<br/>los bancos listados]
    c -->|no| f[1 fila, bank_id=null]
    d --> g[qa_deployment_tests creado]
    e --> g
    f --> g
    g --> h[Ejecutar pruebas por<br/>environment qa/prod × scenario success/error]
    h --> i[upsertQaExecution<br/>status + comments + payloads]
    i --> j{primera ejecución?}
    j -->|sí, deployment en draft| k[promueve deployment a in_progress]
    j -->|no| l[deployment sigue in_progress]
    i --> m[uploadQaEvidence opcional<br/>bucket privado qa-evidence]
    k --> n[Maintainer pide cerrar]
    l --> n
    n --> o[[edge fn qa-deployment-lifecycle<br/>action=close]]
    o -->|incompleto| p[422 + lista de items<br/>pendientes/no justificados]
    o -->|completo| q[promueve dynamic tests<br/>con promote_to_template=true]
    q --> r[status=closed<br/>closed_by, closed_at]
    r --> s[Exportar PDF<br/>opcional, cliente]
```

## Paso 1: Crear el control de cambios

`createQaDeployment()` (`src/services/qa.service.ts`) instancia la matriz desde la plantilla del producto en una sola operación de UI:

1. Lee la plantilla activa (`qa_template_tests` con `active = true`) y los bancos activos del producto.
2. Si no hay pruebas activas en la plantilla, aborta con 422 — un deployment no puede crearse vacío.
3. `INSERT qa_deployments` con `status='draft'`.
4. Para cada test de la plantilla:
   - Si `bank_scoped = false` → una sola fila con `bank_id = null`.
   - Si `bank_scoped = true` y `bank_codes` es `null` → se expande a **una fila por cada banco activo** del producto (agregar un banco nuevo en `qa_banks` lo cubre automáticamente en el próximo deployment, sin tocar la plantilla).
   - Si `bank_scoped = true` y `bank_codes` trae códigos puntuales → se expande solo a esos bancos (si siguen activos).
5. Si el `INSERT` masivo de `qa_deployment_tests` falla, el deployment recién creado se borra (es `draft`, así que la policy de `DELETE` lo permite) para no dejar un control de cambios huérfano sin pruebas.

## Paso 2: Ejecutar pruebas

Desde `QaDeploymentDetailPage`, cada celda de la matriz (`test × environment × scenario`) se registra con `upsertQaExecution()`:

- `status`: `pending` (default) | `passed` | `needs_fix` | `repeat`.
- Guarda `comments`, y opcionalmente `request_payload`/`response_payload` (evidencia textual del request/response probado).
- `onConflict: 'deployment_test_id,environment,scenario'` — re-ejecutar la misma celda actualiza la fila existente en vez de duplicar.
- **Efecto lateral:** si el deployment todavía está en `draft`, la primera ejecución registrada lo promueve a `in_progress` (`UPDATE ... WHERE status='draft'`, condicional para no pisar un `closed` por una race).
- Evidencia (capturas/adjuntos) se sube con `uploadQaEvidence()` al bucket privado `qa-evidence`, bajo la ruta `{deploymentId}/{executionId}/{uuid}-{filename}`; si el `INSERT` en `qa_test_evidence` falla después de subir el archivo, se hace rollback del objeto en Storage.

## Paso 3: Cerrar el control de cambios (solo vía edge function)

RLS bloquea explícitamente que el cliente escriba `status='closed'` — las policies de `UPDATE` sobre `qa_deployments` exigen `status <> 'closed'` tanto en `USING` como en `WITH CHECK`, y las tablas hijas (`qa_deployment_tests`, `qa_test_executions`, `qa_test_evidence`) solo aceptan escritura mientras el deployment padre no esté cerrado. La única vía de cierre/reapertura es el edge function [`qa-deployment-lifecycle`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/qa-deployment-lifecycle/index.ts) (`ALLOWED_ROLES = ['maintainer']`, service role):

1. **Valida completitud.** Para cada `qa_deployment_test`, según `scenarios` (`both`/`success_only`/`error_only`), exige que exista una ejecución **en QA** para cada escenario requerido, y que esté "finalizada": `passed`, o `needs_fix`/`repeat` con un comentario no vacío que lo justifique. Cualquier ejecución registrada en **Prod** también debe estar finalizada si existe (Prod es opcional para cerrar, pero si se registró algo debe estar resuelto). Si algo queda incompleto, responde **422** con la lista completa de `{ test_id, title, environment, scenario, problem }` — la UI la usa para señalar exactamente qué falta.
2. **Promueve pruebas dinámicas.** Las `qa_deployment_tests` con `is_dynamic = true` y `promote_to_template = true` (agregadas ad-hoc durante el testing y marcadas para persistir) se insertan como nuevas filas en `qa_template_tests`, heredando `bank_scoped`/`bank_codes` del banco que tenían asignado. Esto ocurre **antes** de marcar el deployment como cerrado, para que un fallo en la promoción deje el deployment todavía abierto en vez de cerrado con datos a medias.
3. **Cierra.** `UPDATE qa_deployments SET status='closed', closed_by, closed_at`.
4. **Audita** `qa_deployment.closed` con `metadata: { name, version, tests, promoted_to_template }`.

Una vez `closed`, el deployment y todas sus filas hijas quedan de solo lectura para el cliente (las policies de `UPDATE`/`INSERT`/`DELETE` de las tablas hijas verifican `qa_deployments.status <> 'closed'` vía `EXISTS`).

### Reapertura

Mismo edge function, `action: 'reopen'`. Requiere que el deployment esté `closed` (409 si no) y un `reason` no vacío (400 si falta). `UPDATE status='in_progress', reopened_reason, closed_by=null, closed_at=null` y audita `qa_deployment.reopened`. No hay límite de reaperturas ni verificación adicional de completitud al reabrir — vuelve a quedar como cualquier deployment `in_progress`.

## Evidencia (Storage)

Bucket privado `qa-evidence` (creado en la misma migración `022`), con policies `INSERT`/`SELECT`/`DELETE` restringidas a `maintainer` activo. Las imágenes y adjuntos se acceden vía `createSignedUrl()` (`getQaEvidenceUrl`) — nunca son públicas.

## Exportación a PDF

`QaDeploymentDetailPage` importa dinámicamente [`src/components/qa/qaReport.tsx`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/components/qa/qaReport.tsx) (`await import(...)`) para generar el reporte con `@react-pdf/renderer`. El import diferido mantiene la librería fuera del chunk inicial de la app. El PDF se genera **enteramente en el cliente**: portada con metadatos del deployment, tabla de pruebas por categoría con su estado por ambiente/escenario, y un banner de advertencia si el deployment sigue incompleto al momento de exportar. Las imágenes de evidencia se resuelven vía `getQaEvidenceUrl` (signed URL) antes de incrustarlas.

## Casos de error

### Cerrar con pruebas incompletas

`qa-deployment-lifecycle` responde `422 { error: "Pruebas incompletas", incomplete: [...] }`. El cliente (`invokeLifecycle` en `qa.service.ts`) parsea ese cuerpo del `FunctionsHttpError` y lo propaga como `ServiceError.incomplete` para que la UI resalte cada fila pendiente.

### Deployment sin pruebas activas al crear

`createQaDeployment` aborta con 422 antes de insertar nada si la plantilla del producto no tiene tests `active`.

### Reabrir un deployment que no está cerrado

409 `"Solo se puede reabrir un control de cambios cerrado"`.

### Cerrar un deployment ya cerrado

409 `"El control de cambios ya está cerrado"` (idempotencia defensiva; la UI no debería permitir llegar aquí).

## Lecturas relacionadas

- [Tabla qa_* (data model)](../data-model/qa-test-matrix.md)
- [Diagramas de estados](./state-diagrams.md)
