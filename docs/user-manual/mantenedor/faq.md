---
sidebar_position: 7
title: FAQ · Maintainer
---

# Preguntas frecuentes — Maintainer

### "Soy el único Maintainer y necesito cambiar mi rol/password"

Bloqueado por policy. Opciones:

1. **Crear un segundo Maintainer**: registra una cuenta nueva, actívala como Maintainer, y desde ese segundo Maintainer modifica tu cuenta.
2. **Modificación directa en DB** (último recurso, dev autorizado).

### "Un usuario aparece como `inactive` pero dice que puede entrar"

Imposible si RLS funciona. Verifica:
- ¿Su rol es `inactive` realmente? Refresca `/users`.
- ¿La edge function `user-update` falló al desactivar? Revisa audit log.
- Si su JWT no expira, la sesión "se ve" iniciada pero **toda query falla por RLS**. Su UI mostrará errores. No es un riesgo real.

### "¿Cómo borro un usuario completamente?"

Desde Supabase Studio → Auth → eliminar usuario en `auth.users`. La cascada borra `profiles`, `license_request_drafts` y desreferencia `audit_log` (deja `user_id` apuntando a NULL).

⚠️ **No borres usuarios** sin pensarlo. Mejor desactivar — preserva audit trail.

### "Quiero un reporte mensual de licencias creadas"

```sql
SELECT date_trunc('month', created_at) AS mes, COUNT(*) AS total
FROM licenses
GROUP BY mes
ORDER BY mes DESC;
```

### "¿Por qué el audit log no tiene entrada para una acción que sé que pasó?"

Verifica:
- ¿La acción la hizo una edge function? Solo ellas escriben audit log.
- ¿La edge function falló antes de llegar a `writeAuditLog()`? Revisa logs en Supabase Functions.
- Acciones puras de DB (UPDATEs vía SQL) **no se loguean automáticamente**. Loguéalas manualmente.

### "Una solicitud quedó `approved` pero la edge function falló"

Mira `audit_log` con `entity_id = <requestId>` y filtro `*.failed`. Verás el detalle del fallo (HTTP status, body de respuesta API).

Decisión:
- Si el comercio **ya quedó** en ViPPO externo: marca como `completed` y crea fila licenses con los datos de ViPPO.
- Si **no quedó**: reintenta invocando la edge function vía Supabase Functions UI o devuelve la solicitud a `pending_approval` para que Operaciones reintente.

### "¿Cómo agrego una migration nueva?"

1. Crea `supabase/migrations/0XX_descripcion.sql`.
2. Aplica localmente: `supabase db reset` o `supabase db push`.
3. Verifica que no rompe RLS existente.
4. Commit + deploy.

### "¿Cómo agrego una nueva edge function?"

1. `supabase functions new <nombre>`.
2. Edita `supabase/functions/<nombre>/index.ts`.
3. Patrón: `verifyCallerAndGetProfile()` → `requireRole(...)` → lógica → `writeAuditLog()`.
4. `supabase functions deploy <nombre>`.
5. Configura secrets si aplica.

### "¿Hay rollback de migrations?"

No automático. Cada migration debería ser idempotente (`IF NOT EXISTS`, `IF EXISTS`). Para rollback escribe una nueva migration que deshaga.
