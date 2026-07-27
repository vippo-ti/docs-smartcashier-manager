---
sidebar_position: 7
title: Herramienta de prueba de OCR
---

# Herramienta de prueba de OCR

## Objetivo

Probar la extracción automática de datos (OCR) de un comprobante de pago — fecha, banco emisor, banco receptor, monto y referencia — sin necesidad de crear una licencia ni iniciar sesión.

## Acceso

Esta pantalla, `/ocr-test`, es **pública**: no requiere cuenta ni contraseña. Cualquier persona con el enlace puede usarla — es una herramienta de prueba y recolección de datos para mejorar el servicio de OCR, no una función del flujo de licencias.

## Pasos

### 1. Subir el comprobante

Arrastra una imagen o PDF a la zona indicada, o haz click para seleccionar un archivo desde tu equipo.

Formatos aceptados: **JPEG, PNG, WebP, PDF**. Tamaño máximo: **10 MB**.

### 2. Esperar el procesamiento

Verás un spinner con "Procesando documento..." mientras el archivo se envía al servicio de OCR (independiente de esta app).

### 3. Revisar los datos extraídos

Al terminar, la tarjeta de resultado muestra:

| Campo | Descripción |
|-------|-------------|
| Fecha | Fecha del pago detectada en el comprobante. |
| Banco origen | Banco emisor. |
| Banco destino | Banco receptor. |
| Monto | Monto en bolívares. |
| Referencia | Número de referencia de la transacción. |

Cualquier campo que no se haya podido detectar se muestra como "—".

Debajo de los campos puedes desplegar **"Ver texto OCR completo"** para ver el texto crudo que el servicio extrajo de la imagen — útil para entender por qué un campo no se detectó correctamente.

> Si el servicio no logra extraer ningún campo, verás un aviso de error en vez de la tarjeta de datos (con el texto crudo, si lo hay). En ese caso no hay botones de feedback — usa **"Probar otro documento"** para reintentar con otra imagen.

### 4. Confirmar si el resultado es correcto

Cuando sí se extrajeron datos, responde **"¿Los datos extraídos son correctos?"**:

- **Correcto** — los datos coinciden con el comprobante real.
- **Incorrecto** — algún dato está mal o incompleto.

Tu respuesta, junto con el archivo subido y el resultado del OCR, queda guardada para que el equipo pueda revisar y mejorar la precisión del servicio. Una vez enviada, la respuesta queda fija (no se puede cambiar) y aparece un botón **"Probar otro documento"** para iniciar una nueva prueba.

## Resultado esperado

- Puedes repetir la prueba con distintos comprobantes las veces que quieras.
- No queda ningún registro visible para ti después de salir de la pantalla — no hay una sección de "mis pruebas anteriores" en esta herramienta pública.

## Notas

- Esta herramienta no crea licencias, solicitudes ni ningún otro registro del negocio — solo prueba la extracción de OCR.
- Al no requerir sesión, no hay forma de asociar una prueba a un usuario específico.
