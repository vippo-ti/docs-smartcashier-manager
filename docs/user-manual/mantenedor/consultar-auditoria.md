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

Lista de las últimas 200 entradas ordenadas por fecha descendente. Cada fila muestra:

| Columna | Ejemplo |
|---------|---------|
| Fecha | `2026-05-06 14:32:01` |
| Usuario | `operations@vippo.com` |
| Rol | Gerencia Operaciones |
| Acción | `license.created` |
| Entidad | `license` / `<uuid>` |

### 3. Filtros disponibles

- Por **acción**: `license.created`, `license.suspended`, `user.updated`, etc.
- Por **entidad**: `license`, `license_request`, `profile`.
- Por **usuario**: email.
- Por **rango de fechas**.

### 4. Click en una fila

Modal con detalle:

- `old_data` (JSON formateado).
- `new_data` (JSON formateado).
- `metadata` (contiene `reason`, `api_response`, `request_id`, etc.).

> _Captura pendiente: modal de detalle audit log con JSON expandido._

## Casos de uso comunes

### "¿Quién suspendió esta licencia?"

Filtrar por `entity_id = <licenseId>` + `action = license.suspended`. Verás el `user_id` y la `reason` en metadata.

### "¿Qué falló al activar la licencia X?"

Filtrar por `entity_id = <requestId>` + `action LIKE *.failed`. La metadata incluye HTTP status del API ViPPO y body de respuesta.

### "¿Cuántas suspensiones hizo Operaciones esta semana?"

Filtrar por `action = license.suspended` + rango de fechas. Cuenta los resultados.

## Append-only

El audit log **no se puede editar ni borrar** desde la UI ni vía SQL (no hay UPDATE/DELETE policies). Solo el service role de las edge functions puede insertar.

## Exportar

Actualmente la app no tiene botón de export CSV. Para reportes:
- Maintainer puede correr una query SQL en Supabase Studio.
- O pedir a un dev exportar via `psql`.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Sin entradas" | Filtros muy estrictos | Quitar filtros. |
| "Sesión expirada" | JWT venció | Re-login. |

## Siguiente

→ [FAQ Maintainer](./faq.md)
