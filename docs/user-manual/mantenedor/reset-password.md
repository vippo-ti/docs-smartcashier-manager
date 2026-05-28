---
sidebar_position: 3
title: Resetear password
---

# Resetear password de un usuario

## Objetivo

Asignar una nueva contraseña a un usuario que olvidó la suya.

:::note Ya existe recuperación self-service
Desde el login, cualquier usuario puede pedir un enlace de recuperación o un enlace mágico (ver [Acceso y cuenta → Recuperar contraseña](../acceso/recuperar-contrasena.md)). El reset por Maintainer descrito aquí sigue disponible como respaldo (p.ej. usuario sin acceso a su correo).
:::

## Pasos

### 1. Abrir Usuarios

`/users` → click en **"Editar"** del usuario destino.

### 2. Activar "Restablecer contraseña" y elegir modo

Dentro del modal "Editar usuario" marca el checkbox **"Restablecer contraseña"**. Aparece la sub-sección con tres opciones de notificación:

- **No enviar email** — solo cambia la password en backend; tú la comunicas por canal seguro.
- **Enviar contraseña por email** — la contraseña viaja en texto al usuario.
- **Enviar link de reset por email** — el usuario recibe un link y elige su propia contraseña; en este modo **no aparece input de password**.

> El campo de password solo se muestra cuando el modo es "No enviar email" o "Enviar contraseña por email".

### 3. (Si aplica) Definir la contraseña

Cuando el campo está visible:

- Mínimo 8 caracteres (la validación zod `strongPasswordSchema` exige más complejidad).
- Botón **"Generar"** — crea una password aleatoria de 16 chars, la coloca en el input y la copia al portapapeles.
- Botón **"Ver" / "Ocultar"** dentro del input para revelarla.

> ⚠️ La password queda visible mientras la escribes. Asegúrate de no estar compartiendo pantalla.

### 4. Click "Guardar"

- Edge `user-update` recibe `{ password?, passwordEmailMode }`.
- Si modo `plain` con password: actualiza credenciales + envía email con texto.
- Si modo `reset_link`: actualiza credenciales solo cuando el usuario abra el link.
- Si modo `none` con password: actualiza credenciales sin email.
- La password antigua queda invalidada apenas se aplica el cambio.
- El backend responde con `emails_sent: string[]` (p.ej. `['password_plain']` o `['password_reset_link']`); la UI muestra toasts coherentes.

### 5. Comunicar al usuario (si modo "No enviar email")

Por canal seguro (NO por chat público):
- "Tu password fue reseteada. Nueva: `<temp>`. Cámbiala al primer login."

> Actualmente la app **no fuerza** cambio en primer login. Sé proactivo pidiéndolo. Para que el propio usuario elija su contraseña usa el modo **"Enviar link de reset por email"**.

## Combinar con otros cambios

En el mismo modal puedes cambiar simultáneamente:
- Password
- Status
- Rol

Todo en una sola transacción. La edge function aplica los 3.

## Auditoría

Cada reset queda en `audit_log`:

```json
{
  "user_id": "<maintainer-uuid>",
  "user_role": "maintainer",
  "action": "user.updated",
  "entity_type": "profile",
  "entity_id": "<target-uuid>",
  "old_data": { "status": "...", "role": "..." },
  "new_data": { "status": "...", "role": "..." },
  "metadata": {
    "target_email": "user@vippo.com",
    "changed": ["password"],
    "emails_sent": []
  }
}
```

> La password en sí **no** queda en audit log. Solo el flag de que cambió.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Password must be at least 8 characters" | Muy corta | Mínimo 8. |
| "Password must be at most 128 characters" | Muy larga | Reducir. |
| "Failed to update password" | Auth admin error | Logs de edge function. |

## Siguiente

→ [Override de solicitudes](./overrides.md)
