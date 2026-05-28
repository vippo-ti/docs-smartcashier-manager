---
sidebar_position: 3
title: Suspender licencia
---

# Suspender una licencia activa

## Objetivo

Bloquear una licencia activa para que el comercio no pueda procesar pagos vía ViPPO. La suspensión directa se ejecuta vía la edge function `license-set-status` (patrón `admin_change_requests`) y actualiza el status en Trebol + audit log.

## Pre-requisitos

- Licencia en estado `active`.
- Tu cuenta activa con rol `operations_manager` o `maintainer`.
- La licencia debe tener `cv_merchant` (si no, el modal te avisa y no permite confirmar).

## Suspensión directa (camino normal)

Desde el detalle de la licencia, sin pasar por workflow.

### 1. Navegar a la licencia

Dashboard → click en la licencia → `/licenses/:id`.

### 2. Click en "Suspender"

En la parte superior derecha hay un botón **"Suspender"** (variant outline, no "danger red") visible cuando el status es `active`.

> _Captura pendiente: detalle de licencia con botón Suspender._

### 3. Modal "Suspender licencia"

Se abre el componente `StatusActionModal` con `targetStatus='Suspendido'`:

- Campo **Motivo** (textarea) — **obligatorio**, mínimo 3 caracteres. Sin esto el botón "Suspender" queda deshabilitado.
- Resumen del merchant: nombre, RIF, `cv_merchant`.

### 4. Click en "Suspender"

- Se invoca la edge function **`license-set-status`** (no `license-suspend`).
- Body: `{ cv_merchant, new_status: 'Suspendido', reason }`.
- Si éxito: estado actualizado en Trebol, audit log con la acción correspondiente.
- Toast verde: **"Licencia suspendida"**.

> El antiguo `license-suspend` solo se usa desde el workflow clásico (cuando una solicitud `suspension` ya `pending_approval` se aprueba). Para la acción directa siempre es `license-set-status`.

## Vía workflow (no expuesto en UI)

El workflow clásico de `request_type='suspension'` existe a nivel de servicio (`approveRequest` lo enruta a `license-suspend`) pero **no hay UI para que un vendedor o gerencia inicie esa solicitud**. Hoy, en la práctica, la suspensión se hace por la ruta directa.

## Resultado esperado

- `licenses.status = 'suspended'`.
- Comercio bloqueado en Trebol.
- Audit log con la acción de cambio de estado, `old_data.status='active'`, `new_data.status='suspended'`, `metadata.reason`.

## Reactivación

La reactivación es una acción regular en la UI. En `/licenses/:id`, cuando el status es `suspended`, aparece el botón **"Reactivar"** (primary). Abre el mismo `StatusActionModal` con `targetStatus='Activo'` y llama a `license-set-status` con `new_status='Activo'`. Disponible para `operations_manager` y `maintainer`. No requiere SQL ni intervención de Maintainer salvo casos excepcionales.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Licencia sin cv_merchant — no se puede cambiar estado en Trebol" | Licencia incompleta | Maintainer debe completar `cv_merchant` antes. |
| "El motivo debe tener al menos 3 caracteres." | Texto del motivo muy corto | Escribe ≥3 caracteres. |
| "Error al cambiar estado" | Falla del upstream Trebol | Reintentar; si persiste, revisar audit log. |

## Siguiente

→ [Agregar cajas](./agregar-cajas.md)
