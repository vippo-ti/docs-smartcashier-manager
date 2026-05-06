---
sidebar_position: 2
title: Gestionar usuarios
---

# Gestionar usuarios

## Objetivo

Activar/desactivar cuentas, asignar roles y supervisar el directorio de usuarios.

## Pre-requisitos

- Cuenta activa con rol `maintainer`.

## Pasos

### 1. Abrir Usuarios

Click en **"Usuarios"** en el menú lateral o navega a `/users`.

### 2. Vista por defecto

Tabla con todos los usuarios:

| Columna | Ejemplo |
|---------|---------|
| Email | `seller@vippo.com` |
| Nombre | `Juan Pérez` |
| Rol | Vendedor |
| Status | Activo / Inactivo |
| Creado | `2026-04-15` |

> _Captura pendiente: tabla de usuarios._

### 3. Click en un usuario

Abre el modal **"Editar usuario"** con campos:

- **Status**: `active` / `inactive`.
- **Rol**: `seller` / `commercial_manager` / `operations_manager` / `maintainer`.
- **Nueva contraseña**: opcional. Mínimo 8 caracteres.

> Verás todos los campos pre-llenados con el estado actual.

### 4. Hacer cambios

Modifica los campos que necesites. Puedes cambiar varios a la vez (status + rol, por ejemplo).

> ⚠️ Cambiar rol surte efecto inmediato. El usuario verá su nuevo menú al siguiente request (o re-login).

### 5. Click "Guardar"

Edge function `user-update` se invoca:

- Valida con Zod (`user_id`, `status?`, `role?`, `password?`).
- Si cambia `password`: llama `auth.admin.updateUserById({ password })`.
- Si cambia `status` o `role`: actualiza fila en `profiles`.
- Si activa (`inactive → active`): llama `auth.admin.updateUserById({ email_confirm: true })` y envía email de bienvenida.
- Inserta entrada en `audit_log` con `old_data` y `new_data`.

Recibes toast verde: "Usuario actualizado".

## Casos comunes

### Activar nuevo signup

1. Usuario se registra → `status='inactive'`, `role='seller'`.
2. Tú abres `/users`, lo encuentras (filtro por status `inactive`).
3. Click → cambia status a `active`. Opcional: cambia rol si va a ser manager.
4. Guardar.
5. Usuario recibe email de bienvenida con su rol.

### Desactivar usuario

1. Click en el usuario → status `inactive` → Guardar.
2. **RLS lo bloquea inmediatamente**: todas las policies exigen `current_user_status() = 'active'`. Su próximo request a Postgres falla aunque su JWT no haya vencido.
3. La sesión activa en su navegador queda inutilizable. Al refrescar verá pantalla de login o `inactive-pending`.

### Promover Vendedor a Operaciones

1. Click en el Vendedor → cambia rol a `operations_manager` → Guardar.
2. Su menú lateral cambia inmediatamente (al refrescar).

## Restricciones

⚠️ **No puedes editar tu propia fila**. La policy `profiles: maintainer update others` exige `id ≠ auth.uid()`. Si intentas, verás error "Cannot modify your own account".

Para auto-cambios pide a otro Maintainer.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Cannot modify your own account" | Intentaste editarte | Otro Maintainer debe hacerlo. |
| "No changes provided" | Submitiste sin cambios | Modificar al menos un campo. |
| "Failed to update password" | Auth admin error | Revisar logs de edge function. |
| "User not found" | UUID inválido | Refrescar lista. |

## Siguiente

→ [Resetear password](./reset-password.md)
