---
sidebar_position: 4
title: Primer arranque
---

# Primer arranque

Tras `npm run dev` deberías ver la app en [http://localhost:5173](http://localhost:5173).

## Login en mock mode

Si `VITE_MOCK_AUTH=true`, hay 4 usuarios seed pre-cargados (uno por rol). Todos usan password `test123`:

| Email | Rol |
|-------|-----|
| `seller@vippo.com` | Vendedor |
| `commercial@vippo.com` | Gerencia Comercial |
| `operations@vippo.com` | Gerencia Operaciones |
| `maintainer@vippo.com` | Maintainer |

Definidos en [`src/services/auth.mock.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/src/services/auth.mock.ts).

## Primera vista: Dashboard

Tras login, la app redirige a `/dashboard` que muestra la lista de licencias.

- **Vendedor**: ve un dashboard vacío al inicio (no tiene licencias creadas).
- **Gerencia Comercial / Operaciones / Maintainer**: ve todas las licencias (vacío en una instalación nueva).

## Crear tu primera solicitud

Como vendedor:

1. Click en **"Nueva licencia"** o navega a `/licenses/new`.
2. Completa el formulario con datos de un comercio de prueba.
3. Submit → la solicitud queda en `pending_review`.

## Avanzar el workflow

Cierra sesión y entra como **comercial**:

1. Navega a `/requests`.
2. Verás la solicitud en `pending_review`.
3. Click en la solicitud → aprueba la revisión → pasa a `pending_approval`.

Cierra sesión y entra como **operaciones**:

1. Navega a `/requests`.
2. Verás la solicitud en `pending_approval`.
3. Click en la solicitud → aprueba → se invoca la edge function (en mock mode esto falla porque no hay Supabase real, pero el flujo UI funciona).

## Siguientes pasos

- Lee el [Manual de Usuario](../user-manual/overview.md) por rol.
- Explora la [Arquitectura](../architecture/overview.md).
- Revisa los [Workflows](../workflows/license-creation.md) en detalle.
