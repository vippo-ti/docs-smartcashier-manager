---
sidebar_position: 5
title: Consultar reportes
---

# Consultar reportes de operaciones

## Objetivo

Consultar las operaciones de pago procesadas (P2C y C2P) en un rango de fechas, con la posibilidad de filtrar por tipo de operación y por comercio. Los resultados se muestran en una tabla y puedes descargarlos en CSV.

## Pre-requisitos

- Tu cuenta activa con rol `operations_manager` o `maintainer`. Vendedor y Comercial **no** ven esta sección.
- Saber qué quieres consultar: producto, rango de fechas y, opcionalmente, operación o comercio.

## Pasos

### 1. Abrir Reportes

Click en **"Reportes"** en el menú lateral, o navega a `/reports`.

> _Captura pendiente: pantalla de Reportes con la tarjeta de filtros._

### 2. Definir los filtros

La tarjeta **"Filtros"** tiene cinco campos:

| Campo | Notas |
|-------|-------|
| **Producto** | Obligatorio. `C2P — Vueltos y cobros` (valor por defecto) o `P2C — Validaciones`. |
| **Fecha inicio** | Obligatoria. Por defecto, el primer día del mes actual. |
| **Fecha fin** | Obligatoria. Por defecto, hoy. Debe ser **igual o posterior** a la fecha inicio. |
| **Operación** | Opcional. Por defecto **"Todas"**. Ver tabla de operaciones abajo. |
| **cv_merchant** | Opcional. Código de comercio de **exactamente 5 dígitos**, o vacío para todos los comercios. |

Tipos de operación disponibles:

| Código | Significado |
|--------|-------------|
| (vacío) | Todas |
| `PM` | Validación Pago Móvil |
| `TR` | Validación Transferencia |
| `CH` | Vuelto |
| `CG` | Cobro C2P |
| `DB` | Cobro Débito Inmediato |

:::tip
Si dejas **cv_merchant** vacío, el reporte incluye todos los comercios. Si lo llenas, debe tener exactamente 5 dígitos — cualquier otro valor mostrará el error "Debe ser 5 dígitos o vacío".
:::

### 3. Generar el reporte

Click en **"Generar reporte"**. Mientras se consulta, la tabla muestra un esqueleto de carga.

Al terminar:

- Si hay resultados, un toast verde indica cuántos registros se obtuvieron (ej. "245 registros obtenidos").
- Si la consulta no devuelve nada, verás un toast informativo "La consulta no devolvió resultados" y el mensaje **"Sin resultados"** en pantalla.
- Si ocurre un error, un toast rojo muestra el mensaje.

### 4. Leer la tabla

Las columnas se **derivan automáticamente** de los campos que devuelve la consulta — no son fijas. Los nombres técnicos se traducen a etiquetas legibles (por ejemplo `razonsocial` → "Razón Social", `fecha_pago` → "Fecha Pago"). Las celdas vacías se muestran como **—**.

La tabla se pagina de **100 en 100** registros. En la parte superior verás:

- "Mostrando **X**–**Y** de **Z**" con el rango y el total.
- Botones **Anterior** / **Siguiente** y el indicador "Página N / M".

### 5. Descargar CSV (opcional)

Click en **"Descargar CSV"** (junto al botón de generar). Esto exporta **todos** los registros de la consulta actual (no solo la página visible) a un archivo con nombre del estilo `reporte_C2P_<fecha>.csv`.

> El botón está deshabilitado mientras no haya resultados o mientras la consulta esté en curso.

## Resultado esperado

- Tabla con las operaciones del rango y filtros seleccionados.
- Cada consulta queda registrada en el audit log (acción `report.queried` en éxito, `report.failed` si el upstream falla), con los filtros en `metadata`.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Producto requerido" | No se seleccionó producto | Elige P2C o C2P. |
| "Fecha inicio requerida" / "Fecha fin requerida" | Falta una fecha | Completa ambas fechas. |
| "Fecha fin debe ser >= inicio" | El rango está invertido | Ajusta las fechas. |
| "Debe ser 5 dígitos o vacío" | cv_merchant mal formado | Usa exactamente 5 dígitos o déjalo vacío. |
| "Error al consultar el reporte" | El servicio upstream no respondió | Reintentar en minutos. La falla queda en audit log (`report.failed`). |

## Siguiente

→ [FAQ Operaciones](./faq.md)
