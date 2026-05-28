---
sidebar_position: 3
title: Ver mis solicitudes
---

# Ver el estado de mis solicitudes

## Objetivo

Saber en qué etapa del workflow está cada una de tus solicitudes.

## Dónde verlas

Como vendedor **no tienes acceso a la lista `/requests`** (esa página es para gerencias). Tus solicitudes en proceso las ves desde:

1. **Tras crearlas el sistema te redirige al Dashboard** (`/dashboard`) con el toast "Solicitud enviada — pendiente de revisión". **No** te redirige al detalle de la solicitud (`/requests/:id`).
2. **Detalle directo**: si conoces el ID, navega a `/requests/<id>`. RLS te permite ver solo las tuyas.

> Como no hay redirect ni link automático al detalle, te recomendamos anotar tú el ID/URL si necesitas volver (planilla, email).

## Estados posibles

| Estado | Qué significa | Quién la maneja ahora |
|--------|---------------|----------------------|
| `pending_review` | Recién creada. Esperando revisión. | Gerencia Comercial |
| `pending_approval` | Pasó revisión. Esperando aprobación. | Gerencia Operaciones |
| `approved` | Aprobada. Pendiente de ejecutar la activación externa. | Sistema (edge function) |
| `completed` | Licencia creada exitosamente. ✅ | Listo |
| `rejected` | Rechazada en revisión o aprobación. | Tú (puedes corregir y crear nueva) |

> _Captura pendiente: badge de estado en /requests/:id_

## Si quedó `completed`

- Verás el detalle con la licencia generada.
- La licencia aparecerá en el Dashboard.
- Verás las APIkeys (`apikey_c2p`, `apikey_p2c`) y el `cv_merchant` para entregar al comercio.

## Si quedó `rejected`

- Verás el campo "Razón del rechazo" con la nota del revisor.
- Puedes crear una **nueva solicitud** corregida. No se puede "reabrir" una rechazada.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Solicitud no encontrada" | El ID no existe o no es tuyo (RLS) | Verificar que es una solicitud propia. |
| "Esta página no es accesible para tu rol" | Intentaste entrar a `/requests` (sin :id) | Usa el link directo `/requests/<id>`. |

## Siguiente

→ [Usar borradores](./usar-borradores.md)
