---
sidebar_position: 7
title: Matriz de pruebas QA
---

# Matriz de pruebas QA (control de cambios)

## Objetivo

Documentar y ejecutar el plan de pruebas de un pase a producción: qué se probó, en qué ambiente (QA y/o Prod), con qué resultado, y con qué evidencia (capturas, requests/responses). Al final se genera un informe PDF descargable.

## Pre-requisitos

- Cuenta activa con rol `maintainer`. Las tres pantallas (`/qa`, `/qa/plantilla`, `/qa/:id`) están restringidas a Maintainer en el router — ningún otro rol las ve en el menú lateral ni puede navegarlas directamente.

## Conceptos clave

| Concepto | Qué es |
|----------|--------|
| **Producto** | Agrupador de más alto nivel (ej. "SmartCashier"). Cada producto tiene su propia plantilla y sus propios bancos. |
| **Plantilla** | El catálogo reutilizable de pruebas base y bancos integradores de un producto. Vive en `/qa/plantilla`. |
| **Control de cambios** | Una instancia concreta de pruebas para un pase específico (ej. "Pase a producción — biopago email OTP"). Al crearlo se copia ("snapshot") la plantilla activa del producto. |
| **Prueba por banco** | Una prueba de plantilla marcada como "por banco" se expande a **una fila por cada banco activo** al crear el control — agregar un banco nuevo a la plantilla lo cubre automáticamente en el próximo control (no retroactivo a controles ya creados). |
| **Escenario** | Éxito o Error. Una prueba puede aplicar a ambos, solo éxito o solo error. |
| **Ambiente de ejecución** | QA o Producción — cada celda de la matriz combina prueba × ambiente × escenario. |

## Pasos

### 1. Abrir la Matriz QA

Click en **"Matriz QA"** en el menú lateral, o navega a `/qa`.

> _Captura pendiente: listado de controles de cambios._

### 2. Gestionar la plantilla (una vez, y cada vez que cambie el alcance)

Click en **"Gestionar plantilla"** (o navega a `/qa/plantilla`). Tiene dos pestañas:

**Pestaña "Pruebas"**

- Botón **"Nueva prueba"**: categoría (con autocompletar sobre categorías existentes), título, pasos, escenarios (Ambos / Solo éxito / Solo error), resultado esperado (éxito y/o error según escenario elegido).
- Checkbox **"Prueba por banco"**: al marcarla aparece la lista de bancos activos del producto para elegir cuáles aplican. Sin selección = todos los bancos activos, **incluidos los que se agreguen después**.
- Checkbox **"Activa"**: solo las pruebas activas se copian a los nuevos controles de cambios. Para dejar de usar una prueba en futuros controles, desactívala en vez de eliminarla — así conservas el historial.
- **Editar** / **Eliminar**: eliminar una prueba de la plantilla no afecta los controles ya creados (conservan su copia); solo deja de incluirse en los próximos.
- Las pruebas marcadas con la etiqueta **"promovida"** llegaron aquí automáticamente porque un control de cambios las agregó como dinámicas y se cerró marcando "agregar a la plantilla" (ver paso 6).

**Pestaña "Bancos"**

- Botón **"Nuevo banco"**: código y nombre.
- **Activar / Desactivar** por fila. Solo los bancos activos se usan al instanciar un nuevo control de cambios.

Si necesitas otro producto, usa **"Nuevo producto"** junto al selector — la plantilla nace vacía y hay que cargarle pruebas y bancos.

### 3. Crear un nuevo control de cambios

Desde `/qa`, click **"Nuevo control de cambios"**:

| Campo | Notas |
|-------|-------|
| **Producto** | Selecciona el producto (define de qué plantilla se copia). |
| **Nombre** | Ej. "Pase a producción — biopago email OTP". |
| **Versión** | Opcional, ej. `2.7.0`. |
| **Descripción** | Qué cambia en este pase. |

Al confirmar, la matriz se instancia desde la plantilla activa del producto (pruebas por banco expandidas) y quedas en la pantalla de detalle del control, en estado **Borrador**.

### 4. La matriz de ejecución

En `/qa/:id` verás una tabla por categoría con una fila por prueba (banco incluido si aplica) y cuatro columnas de celdas: **QA · Éxito**, **QA · Error**, **Prod · Éxito**, **Prod · Error**. Una celda gris con `—` significa que ese escenario no aplica a esa prueba.

Cada celda muestra un badge de color: pendiente (gris), correcta (verde), corregir (rojo), repetir (ámbar), y un ícono 📎 si tiene evidencia adjunta.

Arriba de la matriz hay una barra de **avance en QA**: porcentaje de escenarios "finalizados" (correcta, o corregir/repetir con comentario) sobre el total de escenarios requeridos.

### 5. Ejecutar una prueba

Click en cualquier celda para abrir el modal de ejecución. Verás los pasos y el resultado esperado de la prueba (si están documentados en la plantilla), y podrás:

- Elegir **"Resultado de la prueba"**: Pendiente / Correcta / Corregir / Repetir.
- Escribir **comentarios** (obligatorio si el resultado es Corregir o Repetir, para poder cerrar el control más adelante).
- Pegar opcionalmente el **request** y **response** (JSON u otro texto) como referencia técnica.
- **Subir archivos** (capturas de pantalla o adjuntos como PDF/txt/json/har). Las imágenes se previsualizan; el resto se muestra como ícono de archivo. Pasa el mouse sobre una evidencia para ver la ✕ de eliminar.

Click **"Guardar"**. La primera ejecución guardada en un control en estado **Borrador** lo pasa automáticamente a **En progreso**.

:::tip
Mientras el control no esté cerrado puedes volver a cualquier celda cuantas veces necesites — por ejemplo para pasar de "Repetir" a "Correcta" tras un fix.
:::

### 6. Agregar una prueba dinámica (fuera de plantilla)

Si durante la ejecución detectas que hace falta probar algo que no estaba en la plantilla, click **"Agregar prueba"** (visible mientras el control no esté cerrado). Completa categoría, título, pasos, banco (opcional), escenarios y resultados esperados.

Marca el checkbox **"Agregar a la plantilla al cerrar este control"** si quieres que esta prueba se repita en futuros controles de cambios de este producto — quedará promovida automáticamente al cerrar (ver paso 8). Si la dejas sin marcar, es una prueba de una sola vez para este control.

### 7. Descargar el informe

Click **"Descargar informe"** en cualquier momento (antes o después de cerrar) para generar un PDF con el resumen de la matriz y sus resultados. Se descarga con el nombre `informe-pruebas-<nombre del control>.pdf`.

### 8. Cerrar el control de cambios

Click **"Cerrar control"**. El sistema valida que **todos los escenarios QA requeridos** tengan un resultado final: Correcta, o Corregir/Repetir **con comentario**. Si falta algo, aparece un modal **"No se puede cerrar todavía"** listando cada prueba pendiente con su ambiente y escenario.

Si todo está en orden:

- El control pasa a **Cerrado** y la matriz queda de solo lectura.
- Las pruebas dinámicas marcadas para promoción se agregan a la plantilla del producto.
- Verás el toast de confirmación, indicando cuántas pruebas se agregaron a la plantilla si aplica.

> Cerrar y reabrir un control **solo** ocurre a través de la edge function `qa-deployment-lifecycle` — la base de datos bloquea que el cliente escriba `status='closed'` directamente, y un control cerrado es de solo lectura por RLS.

### 9. Reabrir un control cerrado

Click **"Reabrir"** (solo visible en controles cerrados). Debes escribir un **motivo** — queda registrado en auditoría. El control vuelve a quedar editable (deja de estar cerrado) hasta que lo cierres de nuevo.

### 10. Eliminar un control

Solo es posible mientras el control está en estado **Borrador** (antes de registrar cualquier ejecución) — botón **"Eliminar"**. Se pierde el control y toda su matriz; la acción no se puede deshacer.

## Resultado esperado

- Un control de cambios con su matriz completamente ejecutada y evidenciada.
- Un informe PDF descargable como respaldo del pase.
- El control queda **cerrado y de solo lectura**, disponible para consulta futura.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "La plantilla del producto no tiene pruebas activas" | Intentaste crear un control sin haber cargado pruebas en la plantilla | Ve a "Gestionar plantilla" y agrega al menos una prueba activa. |
| "No se puede cerrar todavía" | Quedan escenarios sin resultado final | Completa cada celda listada (resultado + comentario si es Corregir/Repetir). |
| "Producto y nombre son obligatorios" | Falta completar el formulario de nuevo control | Completa ambos campos. |
| No aparece "Matriz QA" en el menú | Tu rol no es Maintainer | Esta sección está restringida a Maintainer. |

## Siguiente

→ [Reportes programados](./envio-programado.md)
