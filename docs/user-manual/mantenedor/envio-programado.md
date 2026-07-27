---
sidebar_position: 8
title: Reportes programados
---

# Reportes programados

## Objetivo

Configurar el envío automático por correo de los 5 reportes legacy (VALIDACIONES, VUELTOS, C2P, CREDICARD, PAYALL) a un destinatario, con la frecuencia que definas — sin depender de que alguien entre a "Reportes" y los descargue manualmente.

:::note Esto es aditivo
El sistema legacy sigue enviando, por su cuenta, sus envíos semanales/mensuales a sus destinatarios de siempre (hardcoded). Esta pantalla **no reemplaza** eso — agrega schedules adicionales configurables por ti.
:::

## Pre-requisitos

- Cuenta activa con rol `maintainer`. La pantalla `/admin/scheduled-reports` está restringida a Maintainer.

## Pasos

### 1. Abrir Reportes programados

Click en **"Reportes programados"** en el menú lateral, o navega a `/admin/scheduled-reports`.

> _Captura pendiente: listado de schedules activos._

### 2. Click "Nuevo schedule"

| Campo | Notas |
|-------|-------|
| **Email destinatario** | A quién le llega el correo con los reportes. |
| **Frecuencia** | Diario, Semanal o Mensual. |
| **Cuenta de comercio** (opcional) | 5 dígitos. Si la dejas vacía, el envío incluye todas las cuentas. Si la llenas, el envío se filtra solo a esa cuenta. |
| **Reportes a enviar** | Marca uno o varios de los 5 (VALIDACIONES, VUELTOS, C2P, CREDICARD, PAYALL). |
| **Activo** | Si está desmarcado, el schedule queda guardado pero no se dispara. |

:::warning PAYALL no admite filtro de cuenta
Si escribes una cuenta de comercio y tenías marcado PAYALL, se desmarca automáticamente (verás un aviso). PAYALL solo puede enviarse sin filtro (todas las cuentas).
:::

### 3. Guardar

El schedule queda creado y su entrada correspondiente en el cron interno queda programada según la frecuencia elegida. Verás el toast **"Schedule creado"**.

### 4. La tabla de schedules

Cada fila muestra: email, frecuencia, reportes incluidos (o "Todos"), cuenta filtrada (o "Todas"), fecha del último envío exitoso, y estado (**Activo** / **Pausado**).

Acciones disponibles por fila:

- **Pausar / Reanudar** — desactiva o reactiva el envío sin borrar la configuración.
- **Editar** — abre el mismo formulario con los valores actuales precargados; puedes cambiar cualquier campo, incluida la cuenta filtrada.
- **Eliminar** — borra el schedule y su entrada programada asociada. No se puede deshacer.

## Casos de uso comunes

### Enviar todos los reportes diarios a un correo

1. "Nuevo schedule" → email, frecuencia **Diario**, deja la cuenta vacía, marca los 5 reportes, Activo.
2. Guardar.

### Enviar solo VALIDACIONES de una cuenta específica cada semana

1. "Nuevo schedule" → email, frecuencia **Semanal**, cuenta `10015`, marca solo VALIDACIONES.
2. Guardar.

### Pausar un envío temporalmente sin perder la configuración

1. Click **"Pausar"** en la fila correspondiente.
2. El schedule queda en estado **Pausado** — no se dispara hasta que hagas click en **"Reanudar"**.

## Restricciones

- No puedes tener dos schedules activos idénticos para el mismo email + frecuencia + cuenta filtrada — usa **Editar** en el existente en vez de crear un duplicado.
- Los cambios que hagas aquí no afectan el envío legacy hardcoded del sistema anterior.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Email inválido" | Formato de correo incorrecto | Revisa el correo. |
| "Selecciona al menos un reporte" | Guardaste sin marcar ningún reporte | Marca al menos uno de los 5. |
| "Desmarca PAYALL (reporte 5) cuando hay filtro de cuenta…" | Intentaste guardar PAYALL junto con una cuenta filtrada | Quita la cuenta o desmarca PAYALL. |
| No aparece "Reportes programados" en el menú | Tu rol no es Maintainer | Esta sección está restringida a Maintainer. |

## Siguiente

→ [Difundir notificaciones](./difundir-notificaciones)
