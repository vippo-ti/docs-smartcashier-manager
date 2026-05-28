---
sidebar_position: 6
title: Consultar auditoría
---

# Consultar el audit log

## Objetivo

Investigar quién hizo qué y cuándo. Indispensable para debugging, compliance y reportes.

## Pre-requisitos

- Cuenta activa con rol `maintainer`. Desde la migración 018 ningún otro rol puede leer el log completo (Operations solo ve sus propias entradas vía la policy `audit_log: read own`).

## Pasos

### 1. Abrir auditoría

Click en **"Auditoría"** en el menú lateral o navega a `/audit`.

### 2. Vista por defecto

Lista de las últimas 500 entradas ordenadas por fecha descendente. La tabla tiene cuatro columnas:

| Columna | Ejemplo |
|---------|---------|
| Acción | `license.created` |
| Entidad | `license` (con `entity_id` truncado debajo) |
| Rol | Gerencia Operaciones (con email debajo) |
| Fecha | `2026-05-06 14:32:01` |

### 3. Filtro disponible

Hay **un único cuadro de búsqueda** que filtra (substring match) sobre los siguientes campos a la vez: `action`, `entity_type`, `entity_id`, `user_role`, `user_email`. No existen filtros por rango de fechas, por entidad ni por usuario por separado, y no hay date pickers.

### 4. Detalle de una fila

Las filas **no son clickeables** y no hay modal de detalle. La tabla muestra solo lo descrito arriba. Para inspeccionar `old_data` / `new_data` / `metadata` consulta directamente la tabla `audit_log` desde Supabase Studio.

## Casos de uso comunes

> Estos casos requieren ir a Supabase Studio porque la UI no expone filtros estructurados ni el detalle del payload.

### "¿Quién suspendió esta licencia?"

Filtrar en SQL por `entity_id = <licenseId>` + `action` correspondiente a cambio de estado. El `user_id` y la `reason` viven en el payload (`metadata`).

### "¿Qué falló al activar la licencia X?"

Filtrar en SQL por `entity_id = <requestId>` + `action LIKE '%.failed'`. La metadata incluye HTTP status del API ViPPO y body de respuesta.

### "¿Cuántas suspensiones hizo Operaciones esta semana?"

Query SQL con `action` correspondiente + rango de fechas. Cuenta los resultados.

## Append-only

El audit log **no se puede editar ni borrar** desde la UI ni vía SQL (no hay UPDATE/DELETE policies). Solo el service role de las edge functions puede insertar.

## Exportar

Actualmente la app no tiene botón de export CSV. Para reportes:
- Maintainer puede correr una query SQL en Supabase Studio.
- O pedir a un dev exportar via `psql`.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "No hay entradas en el log de auditoría." | Búsqueda muy específica o tabla vacía | Vaciar el cuadro de búsqueda. |
| "Sesión expirada" | JWT venció | Re-login. |

## Siguiente

→ [FAQ Maintainer](./faq.md)
