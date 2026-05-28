---
sidebar_position: 1
title: Introducción · Maintainer
---

# Manual del Maintainer

Como **Maintainer** eres el superrol del sistema. Tienes todas las capacidades de los demás roles **más** la administración de usuarios y override de cualquier solicitud.

## Lo que puedes hacer (exclusivo)

- 👥 [Gestionar usuarios](./gestionar-usuarios.md) — activar/desactivar, cambiar rol.
- 🔑 [Resetear passwords](./reset-password.md).
- 🛠️ [Override de solicitudes y datos](./overrides.md).
- 📚 [Consultar catálogos del sistema](./catalogos.md) — pantalla `/admin/catalogs`, restringida a Maintainer desde la migración 018.
- 📊 [Consultar el audit log completo](./consultar-auditoria.md) — desde la migración 018 solo Maintainer puede leer todas las entradas.

Adicional: todo lo que pueden Vendedor, Comercial y Operaciones.

## Sobre tu propia cuenta

Tu **contraseña** la cambias tú mismo vía el flujo self-service desde el login (`/forgot-password` o `/magic-link`).

Para cambios de **rol o estado** en tu propia cuenta, otro Maintainer debe hacerlo desde "Usuarios" (la policy `profiles: maintainer update others` bloquea la auto-edición — protección anti-degradación accidental).

## Tu menú lateral

| Opción | Para qué |
|--------|----------|
| Dashboard | Licencias activas/suspendidas. |
| Nueva licencia | Crear directo. |
| Solicitudes | Bandeja completa. |
| Usuarios | Gestionar todos los profiles. |
| Reportes | Consultar reportes de transacciones. |
| Catálogos | Datos de referencia (estados, tipos, bancos, roles…). |
| Auditoría | Log completo. |

## Responsabilidades clave

1. **Activar nuevos usuarios**: signups quedan en `inactive`. Sin tu intervención no operan.
2. **Asignar roles**: el rol default es `seller`; tú asignas managers cuando corresponda.
3. **Resetear passwords**: existe flow de "olvidé mi contraseña" self-service; tú lo usas como respaldo cuando el usuario no tiene acceso a su correo.
4. **Investigar incidentes**: cuando una edge function falla o hay datos inconsistentes, eres el escalón final.
5. **Override de excepciones**: solicitudes en estados terminales que necesitan corrección.

## Empezar

→ [Gestionar usuarios](./gestionar-usuarios.md)
