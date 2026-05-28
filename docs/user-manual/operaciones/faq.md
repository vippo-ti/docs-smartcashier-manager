---
sidebar_position: 6
title: FAQ · Operaciones
---

# Preguntas frecuentes — Gerencia Operaciones

### "Aprobé pero la licencia no aparece en Dashboard"

Refresca la página. Si la edge function falló (revisa toast rojo o audit log con `*.failed`), la licencia no se creó y la solicitud puede haber quedado en `approved` en vez de `completed`. Pídele a Maintainer revisar.

### "El API ViPPO está caído. ¿Qué hago?"

Las aprobaciones quedarán fallando. Marca las solicitudes urgentes y reintenta cuando el API vuelva. Si el caso es urgente, registra el comercio manualmente en ViPPO desde fuera y luego que Maintainer marque la solicitud como `completed` directamente en DB.

### "Necesito reactivar una licencia suspendida"

Hay flujo UI: en `/licenses/:id`, cuando la licencia está `suspended`, aparece el botón **"Reactivar"** (primary). Llama a la edge function **`license-set-status`** con `new_status='Activo'`. Disponible para `operations_manager` y `maintainer` — no necesitas SQL ni Maintainer salvo casos excepcionales (licencia bloqueada terminal, etc.).

### "¿Puedo aprobar mis propias solicitudes?"

Sí. Si creaste una solicitud directamente (bypass de seller), puedes aprobarla tú mismo. Pero queda registrado en audit log con tu user_id en ambas etapas — usa criterio.

### "Maintainer ve cosas que yo no. ¿Por qué?"

Maintainer tiene acceso a `/users`, `/audit` y `/admin/catalogs` (estos dos últimos quedaron Maintainer-only desde la migración 018) y puede modificar cualquier solicitud. Tú no. Es por diseño.

### "¿Por qué Vendedor no ve `pending_approval`?"

RLS solo le muestra sus propias solicitudes; aunque hayan avanzado, las ve si entra a `/requests/<id>` directo. Pero no tiene `/requests` (lista) en su menú.

### "Aprobación quedó colgada"

Si el modal de aprobación nunca cierra:
1. Revisa la consola del navegador (F12).
2. Probablemente la edge function tardó > 30s y dio timeout. Reintenta.
3. Si la solicitud ya quedó `approved`, **no la apruebes de nuevo** — verifica en audit log si la edge function se completó.

### "¿Puedo hacer add_boxes a una licencia que aún no tiene `cv_merchant`?"

No. La licencia debe estar activa con `cv_merchant`. Si fue creada manualmente sin pasar por `license-register-activate`, está incompleta y debe corregirla Maintainer.
