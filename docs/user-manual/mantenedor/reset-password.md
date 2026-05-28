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

`/users` → click en el usuario.

### 2. En el modal "Editar usuario"

Llena el campo **"Nueva contraseña"**:
- Mínimo 8 caracteres.
- Máximo 128 caracteres.
- Recomendado: usar una password generada (1Password, Bitwarden) y compartirla por canal seguro.

> ⚠️ La password queda visible mientras la escribes. Asegúrate de no estar compartiendo pantalla.

### 3. Click "Guardar"

- Edge `user-update` invoca `auth.admin.updateUserById(user_id, { password })`.
- La password antigua queda invalidada inmediatamente.
- Audit log registra `metadata.changed = ['password']` (sin guardar la password en sí).

### 4. Comunicar al usuario

Por canal seguro (NO por chat público):
- "Tu password fue reseteada. Nueva: `<temp>`. Cámbiala al primer login."

> Actualmente la app **no fuerza** cambio en primer login. Sé proactivo pidiéndolo.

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
    "email_sent": false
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
