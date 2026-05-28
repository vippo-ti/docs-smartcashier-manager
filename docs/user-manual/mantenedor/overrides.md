---
sidebar_position: 4
title: Overrides
---

# Override de solicitudes y datos

## Objetivo

Resolver casos excepcionales donde el flujo normal no permite la corrección. Reservado para Maintainer porque puede romper la integridad si se usa mal.

## Capacidad RLS

La policy `license_requests: maintainer update all` te permite modificar cualquier solicitud sin importar su estado:

```sql
CREATE POLICY "license_requests: maintainer update all"
  ON license_requests FOR UPDATE
  USING (current_user_role() = 'maintainer' AND current_user_status() = 'active');
```

## Casos de uso comunes

### Reabrir una solicitud rechazada

Si un Comercial rechazó por error y el vendedor no puede recrear (por algún motivo):

```sql
UPDATE license_requests
SET status = 'pending_review',
    rejected_by = NULL,
    rejected_at = NULL,
    rejection_reason = NULL
WHERE id = '<request-id>';
```

> Hazlo desde Supabase Studio (SQL editor). La UI no expone esto como botón.

### Marcar solicitud como `completed` manualmente

Si la edge function falló pero el merchant ya está activo en ViPPO externo:

1. Verifica con audit log que `*.failed` realmente no se ejecutó dos veces.
2. Crea la fila `licenses` manualmente con los datos de ViPPO.
3. Update solicitud:

```sql
UPDATE license_requests
SET status = 'completed', license_id = '<new-license-uuid>'
WHERE id = '<request-id>';
```

### Editar datos de comercio en una licencia

Si un comercio cambió de email o teléfono, edita directamente en `licenses`:

```sql
UPDATE licenses
SET email = 'nuevo@example.com', updated_by = '<your-uuid>', updated_at = now()
WHERE id = '<license-id>';
```

> **Recomendado**: dejar nota en audit_log manualmente para trazabilidad. La app no lo hace por ti en este caso.

### Reactivar licencia suspendida

> El flujo normal es el botón **"Reactivar"** en `/licenses/:id` (visible para `operations_manager` y `maintainer` cuando la licencia está `suspended`). Invoca la edge function `license-set-status` con `new_status='Activo'` y coordina el cambio con Trebol automáticamente. Sólo recurre al SQL de abajo como último override si el flujo UI no funciona.

```sql
UPDATE licenses
SET status = 'active', updated_by = '<your-uuid>', updated_at = now()
WHERE id = '<license-id>';
```

⚠️ Si lo haces por SQL, coordina con ViPPO/Trebol externo — el comercio sigue suspendido en su lado hasta que reactives ahí también.

## Borrar drafts ajenos

La policy `drafts: maintainer delete` te permite limpiar drafts de cualquier usuario. Útil si el usuario fue desactivado pero dejó drafts orfanados:

```sql
DELETE FROM license_request_drafts
WHERE created_by = '<user-uuid>';
```

> O la cascade del FK lo hará automáticamente cuando borres el `auth.users` (no se hace desde la app, ojo).

## Buenas prácticas

1. **Siempre logger en audit_log manualmente** cuando hagas overrides desde SQL:

   ```sql
   INSERT INTO audit_log(user_id, user_role, action, entity_type, entity_id, metadata)
   VALUES (
     '<your-uuid>', 'maintainer', 'request.override',
     'license_request', '<request-id>',
     '{"reason": "...", "previous_state": "..."}'::jsonb
   );
   ```

2. **Avisar al equipo** antes de overrides masivos.

3. **Backup** antes de operaciones masivas (Supabase tiene snapshots automáticos pero verifica).

4. **Nunca compartas service role key**. Para overrides usa Supabase Studio (con tu auth) — no el service role.

## Siguiente

→ [Consultar catálogos](./catalogos.md)
