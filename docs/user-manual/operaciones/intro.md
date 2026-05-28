---
sidebar_position: 1
title: Introducción · Gerencia Operaciones
---

# Manual de Gerencia Operaciones

Como **Gerencia Operaciones** eres el **aprobador final**. Tu acción dispara las llamadas reales a la API ViPPO externa que registran, activan, suspenden o escalan licencias.

## Lo que puedes hacer

- ✅ [Aprobar solicitudes en `pending_approval`](./aprobar-solicitudes.md)
- ⏸️ [Suspender una licencia activa](./suspender-licencia.md)
- ➕ [Agregar cajas a una licencia](./agregar-cajas.md)
- 📈 [Consultar reportes](./consultar-reportes.md)
- ❓ [Errores comunes](./faq.md)

## Tu pantalla principal

`/requests` con filtro `pending_approval` activado. Esa es tu cola de trabajo.

## Tu menú lateral

| Opción (label real) | Para qué |
|--------|----------|
| Dashboard | Ver licencias activas/suspendidas. |
| Aprobaciones | Bandeja con todas las solicitudes (el label en tu sidebar es **"Aprobaciones"**, no "Solicitudes"). |
| Nueva licencia | Crear directamente (bypass de revisión) si es necesario. |
| Reportes | Consultar reportes de transacciones. |

## Importancia

Tus acciones son **irreversibles desde el punto de vista del API ViPPO**:
- Aprobar `creation` → comercio queda registrado y activo en ViPPO.
- Aprobar `suspension` → comercio bloqueado para procesar pagos.
- Aprobar `add_boxes` → cajas adicionales facturables.

Por eso confirma siempre antes de aprobar.

## Empezar

→ [Aprobar solicitudes](./aprobar-solicitudes.md)
