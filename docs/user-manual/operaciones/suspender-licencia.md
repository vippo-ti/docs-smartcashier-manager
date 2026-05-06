---
sidebar_position: 3
title: Suspender licencia
---

# Suspender una licencia activa

## Objetivo

Bloquear una licencia activa para que el comercio no pueda procesar pagos vía ViPPO. Se llama al API externo (`POST /suspender`) y se actualiza el status local.

## Pre-requisitos

- Licencia en estado `active`.
- Tu cuenta activa con rol `operations_manager` o `maintainer`.

## Dos rutas para suspender

### Opción A — Suspensión directa (recomendado para casos urgentes)

Desde el detalle de la licencia, sin pasar por workflow.

#### 1. Navegar a la licencia

Dashboard → click en la licencia → `/licenses/:id`.

#### 2. Click en "Suspender licencia"

Botón rojo en la parte superior.

> _Captura pendiente: detalle de licencia con botón Suspender._

#### 3. Modal de confirmación

Campo **Razón** (opcional pero recomendado) — quedará en `audit_log.metadata.reason`.

#### 4. Click en "Suspender"

- Edge function `license-suspend` se invoca.
- Llama a `POST /suspender` con `{ identification }`.
- Si éxito: `licenses.status='suspended'`, audit log con `action='license.suspended'`.
- Toast verde: "Licencia suspendida".

### Opción B — Vía workflow

Para casos donde quieras dejar registro formal de revisión:

1. Crear solicitud `request_type='suspension'` apuntando a `target_license_id`.
2. La revisa Comercial → pasa a `pending_approval`.
3. Tú apruebas → invoca `license-suspend`.

> Esta ruta es más burocrática. Solo úsala si tu organización lo requiere.

## Resultado esperado

- `licenses.status = 'suspended'`.
- Comercio bloqueado en ViPPO externo.
- Audit log con `action='license.suspended'`, `old_data.status='active'`, `new_data.status='suspended'`, `metadata.reason`.

## Reactivación

⚠️ **No hay edge function de "reactivación" por ahora**. Para reactivar una licencia suspendida:

1. Maintainer puede hacer `UPDATE licenses SET status='active'` desde DB directamente.
2. Y opcionalmente llamar `POST /reactivar` (o equivalente) en API ViPPO desde fuera del sistema.

Esto es por diseño — la suspensión se considera una acción seria que no se debe revertir sin review.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "License is already suspended" | Ya está suspendida | Refrescar la página. |
| "Error al suspender en API externa" | API ViPPO no responde | Reintentar en minutos. Si persiste, revisar audit log. |
| "License not found" | ID inválido o RLS | Verificar URL. |

## Siguiente

→ [Agregar cajas](./agregar-cajas.md)
