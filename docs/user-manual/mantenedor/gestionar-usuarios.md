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

Tabla con todos los usuarios (columnas reales):

| Columna | Ejemplo |
|---------|---------|
| Usuario (nombre + email) | `Juan Pérez` / `seller@vippo.com` |
| Rol | Vendedor |
| Estado | Activo / Inactivo |
| Registrado | `2026-04-15` |
| Acciones | botones **Activar** (solo si está `inactive`) y **Editar** |

> _Captura pendiente: tabla de usuarios._

### 3. Click en "Editar" (o "Activar")

- **Editar** abre el modal "Editar usuario" en modo libre.
- **Activar** (visible solo cuando el usuario está inactivo) abre el mismo modal con `status='active'` precargado y foco en el select de rol — atajo para activar y asignar rol en un solo paso.

El modal tiene:

- **Estado**: toggle pill entre **Activo** / **Inactivo**.
- **Rol**: select `seller` / `commercial_manager` / `operations_manager` / `maintainer`.
- **Restablecer contraseña** (checkbox). Cuando se marca aparece la sub-sección con tres modos de notificación por email:
  - **No enviar email** — solo cambia la contraseña en backend.
  - **Enviar contraseña por email** — la contraseña viaja en texto al usuario.
  - **Enviar link de reset por email** — el usuario recibe un link y elige su propia contraseña; no se pide password en este modo.
- Botón **"Generar"** que crea una contraseña aleatoria de 16 caracteres, la coloca en el campo y la **copia al portapapeles**.
- Botón **"Ver" / "Ocultar"** dentro del input para revelar la contraseña tipeada.

> Verás todos los campos pre-llenados con el estado actual. Los controles aparecen deshabilitados si el usuario seleccionado eres tú.

### 4. Hacer cambios

Modifica los campos que necesites. Puedes cambiar varios a la vez (status + rol + password, por ejemplo).

> ⚠️ Cambiar rol surte efecto inmediato. El usuario verá su nuevo menú al siguiente request (o re-login).

### 5. Click "Guardar"

Edge function `user-update` se invoca:

- Valida payload (`user_id`, `status?`, `role?`, `password?`, `passwordEmailMode?`).
- Si cambia `password` o `passwordEmailMode='reset_link'`: actualiza credenciales o dispara el envío del link.
- Si cambia `status` o `role`: actualiza fila en `profiles`.
- Si activa (`inactive → active`): manda email de activación.
- Inserta entrada en `audit_log` con `old_data` y `new_data`.

Recibes toast verde: "Usuario actualizado". Si hubo envío de email también verás toasts adicionales según el resultado: "Email de activación enviado", "Email de desactivación enviado", "Contraseña enviada por email" o "Link de reset enviado" (el backend responde con `emails_sent: string[]`).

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

⚠️ **No puedes editar tu propia fila**. La policy `profiles: maintainer update others` exige `id ≠ auth.uid()`, y `UserEditModal` muestra el aviso "No puedes modificar tu propia cuenta de Maintainer" + deshabilita los controles. Si intentas guardar, el cliente bloquea con toast "No puedes modificar tu propia cuenta".

Para auto-cambios pide a otro Maintainer.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "No puedes modificar tu propia cuenta" | Intentaste editarte | Otro Maintainer debe hacerlo. |
| "Sin cambios para guardar" | Submitiste sin cambios | Modificar al menos un campo. |
| "Error al actualizar usuario" | Falla en edge function | Revisar logs de Supabase Functions. |

## Siguiente

→ [Resetear password](./reset-password.md)
