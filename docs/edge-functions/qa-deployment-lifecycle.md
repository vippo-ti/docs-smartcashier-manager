---
sidebar_position: 25
title: qa-deployment-lifecycle
---

# `qa-deployment-lifecycle`

Único endpoint autorizado para **cerrar o reabrir** un `qa_deployments` (control de cambios). RLS bloquea que el cliente escriba `status='closed'` directamente, así que esta edge function es el único writer de esa transición — valida completitud, promueve dynamic tests marcados para plantilla, y audita.

Ver detalle del modelo de datos en [Matriz de pruebas QA](../data-model/qa-test-matrix.md) y del workflow en [Workflow · Matriz de pruebas QA](../workflows/qa-test-matrix.md).

## Endpoint

```
POST /functions/v1/qa-deployment-lifecycle
```

## Auth

- `Authorization: Bearer <JWT>` requerido.
- Roles: **`maintainer`** (único rol permitido — la matriz QA es maintainer-only end-to-end).
- profile.status='active'.
- Header `x-environment: qa|prod` requerido (para sellar el audit log, aunque el deployment no sea env-scoped).

## Request body

```ts
{
  action: "close" | "reopen",
  deployment_id: string,        // UUID
  reason?: string               // requerido solo para action=reopen
}
```

## Response (200)

```ts
// close
{ deployment_id: string, status: "closed", promoted_to_template: number }

// reopen
{ deployment_id: string, status: "in_progress" }
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `deployment_id is required` | Body sin `deployment_id` |
| 400 | `action must be 'close' or 'reopen'` | `action` inválido |
| 400 | `El motivo de reapertura es obligatorio` | `reopen` sin `reason` no-vacío |
| 401 | Auth errors | Token inválido / cuenta no activa |
| 403 | `Role '<role>' is not authorized for this action` | Rol no permitido |
| 404 | `Deployment not found` | No existe `qa_deployments.id = deployment_id` |
| 409 | `Solo se puede reabrir un control de cambios cerrado` | `reopen` sobre deployment no-cerrado |
| 409 | `El control de cambios ya está cerrado` | `close` sobre deployment ya cerrado |
| 422 | `El control de cambios no tiene pruebas` | `close` con cero `qa_deployment_tests` |
| 422 | `Pruebas incompletas` + lista de `incomplete[]` | `close` con ejecuciones faltantes o en estado no-final sin comentario |
| 500 | `<rpc error msg>` / `err.message` | Error de DB o excepción no controlada |

## Lógica

1. **`callerEnv = readEnvironment(req)`** + **Auth + requireRole** (`['maintainer']`).
2. **Valida** `deployment_id` y `action` (`"close" | "reopen"`).
3. **SELECT** la fila de `qa_deployments` por `id`.
4. **`action='reopen'`**:
   - 409 si `deployment.status !== 'closed'`.
   - 400 si `reason` ausente o solo-whitespace.
   - `UPDATE qa_deployments SET status='in_progress', reopened_reason=reason, closed_by=NULL, closed_at=NULL`.
   - Audit `qa_deployment.reopened` con `metadata: { reason, name }`.
   - Return `{ deployment_id, status: 'in_progress' }`.
5. **`action='close'`**:
   - 409 si ya estaba `'closed'`.
   - 422 si el deployment no tiene `qa_deployment_tests`.
   - **Carga ejecuciones**: `SELECT * FROM qa_test_executions WHERE deployment_test_id IN (...)`.
   - **Calcula `incomplete[]`** (ver "Reglas de completitud" abajo).
   - Si hay incompletos → 422 con la lista.
   - **Promueve dynamic tests**: `qa_deployment_tests` con `is_dynamic=true AND promote_to_template=true AND template_test_id IS NULL` se insertan como `qa_template_tests` (manteniendo `bank_scoped`/`bank_codes` si el test original tenía banco, y propagando `origin_deployment_id`).
   - `UPDATE qa_deployments SET status='closed', closed_by=caller.id, closed_at=now()`.
   - Audit `qa_deployment.closed` con `new_data: { status, closed_at }, metadata: { name, version, tests, promoted_to_template }`.
   - Return `{ deployment_id, status: 'closed', promoted_to_template }`.

## Reglas de completitud (action='close')

- **Para cada `qa_deployment_tests`** se generan las ejecuciones según `scenarios`:
  - `both` → 2 ejecuciones requeridas: `(qa, success)` y `(qa, error)`.
  - `success_only` → 1 ejecución requerida: `(qa, success)`.
  - `error_only` → 1 ejecución requerida: `(qa, error)`.
- **Estado final** = `'passed'` (siempre OK) **o** estado distinto con `comments` no-vacío (justificación obligatoria para `needs_fix` / `repeat`).
- **Ejecuciones en `prod`** también se validan (pueden existir aunque el `scenarios` no las requiera — toda ejecución grabada debe ser final).
- Una ejecución `'pending'` se reporta como `"sin resultado registrado"`.

## Source

[`supabase/functions/qa-deployment-lifecycle/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/qa-deployment-lifecycle/index.ts)

## Test manual

```bash
# Close
curl -X POST https://<ref>.supabase.co/functions/v1/qa-deployment-lifecycle \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"action":"close","deployment_id":"<uuid>"}'

# Reopen
curl -X POST https://<ref>.supabase.co/functions/v1/qa-deployment-lifecycle \
  -H "Authorization: Bearer <maintainer-jwt>" \
  -H "x-environment: qa" \
  -H "Content-Type: application/json" \
  -d '{"action":"reopen","deployment_id":"<uuid>","reason":"Faltaron pruebas de error en Bancaribe"}'
```

## Notas

- **Único writer de `status='closed'`**: la policy RLS de `qa_deployments` rechaza UPDATE que escriba ese estado desde el cliente. Saltarse la edge function requiere SQL directo en Supabase Studio.
- **Promoción de tests dinámicos**: solo aplica a `qa_deployment_tests` con `is_dynamic=true` (los que se agregaron ad-hoc durante el testing, no los que vinieron de la plantilla). El campo `promote_to_template` lo setea el maintainer al crear el test dinámico.
- **`closed_by` / `closed_at`**: el nombre y timestamp del cierre. Un `reopen` los limpia.
- **`reopened_reason`**: texto libre obligatorio — facilita la auditoría posterior.
- **Cierre idempotente**: si ya está cerrado, `close` devuelve 409 (no es no-op silencioso).
