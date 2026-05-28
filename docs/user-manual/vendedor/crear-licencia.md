---
sidebar_position: 2
title: Crear una solicitud
---

# Crear una solicitud de licencia

## Objetivo

Generar una nueva solicitud de licencia POS para un comercio. La solicitud quedará en estado `pending_review` hasta que Gerencia Comercial la revise.

## Pre-requisitos

- Tu cuenta debe estar activa.
- Tener todos los datos del comercio a la mano:
  - Nombre del comercio (razón social)
  - Identificación (RIF/Cédula)
  - Nombre y apellido del representante
  - Email y teléfono
  - Banco y número de cuenta
  - Contraseña administrativa para el panel del comercio
  - Permisos API a habilitar (Smart, Vuelto, Cobro, Validación)
  - Credencial API si aplica

## Pasos

### 1. Abrir el formulario

Click en **"Nueva licencia"** en el menú lateral, o navega a `/licenses/new`.

> _Captura pendiente: pantalla del menú lateral con la opción Nueva licencia destacada._

### 2. Completar la sección "Datos del comercio"

| Campo | Ejemplo | Notas |
|-------|---------|-------|
| Nombre del comercio | "Tienda Mar Caribe C.A." | Razón social. Letras y números. |
| Identificación | "J123456789" | RIF o cédula. Debe ser único en el sistema. |
| Nombres | "Juan" | Persona contacto. |
| Apellidos | "Pérez" | |
| Email | "juan@tienda.com" | Formato email válido. |
| Teléfono | "04141234567" | Solo dígitos. |

### 3. Seleccionar el banco

Dropdown con los bancos permitidos:

- 0102 — Banco de Venezuela
- 0114 — Bancaribe
- 0134 — Banesco
- 0138 — Banco Plaza

> Hay muchos más bancos en el sistema, pero solo estos 4 están aprobados para nuevos comercios. Si tu comercio usa otro banco, contacta a Gerencia Comercial.

Luego ingresa el **Número de cuenta** del banco seleccionado.

### 4. Configurar credenciales y permisos API

| Campo | Notas |
|-------|-------|
| Contraseña administrativa | Mínimo 8 caracteres autogenerados. La usará el comercio para entrar a su panel. Botón "Regenerar password" la sustituye. |
| Permiso "SmartCashier" | Activado por default. API principal POS. |
| Permiso "Vuelto" | Opcional. Cambio de divisas. |
| Permiso "Cobro" | Opcional. Cobros directos. |
| Permiso "Validación" | Opcional. Validación de transacciones. |

#### Credenciales según el banco

El formulario observa el banco seleccionado y muestra los campos de credencial correspondientes:

- **Banesco (0134)**: la afiliación de "transferencia inmediata" exige **dos** credenciales con nombres fijos. El formulario pide **API Key 1 (`change`)** y **API Key 2 (`validate`)**. Ambas son obligatorias y deben tener exactamente 32 caracteres en mayúsculas/dígitos (`^[A-Z0-9]{32}$`). Los nombres `change` y `validate` los envía el cliente automáticamente como `credential_name_1` / `credential_name_2` — no aparecen como inputs en la UI.
- **Otros bancos** (0102 Banco de Venezuela, 0114 Bancaribe, 0138 Banco Plaza): solo se muestra **API Key inicial** (`credential_apikey`). Los campos `credential_name_1`, `credential_apikey_2` y `credential_name_2` se envían vacíos.

:::warning Sensibles
La contraseña administrativa y las API keys **no se guardan en borradores** (`license_request_drafts.payload`) ni en `sessionStorage`. Al volver a abrir un borrador, esos campos quedan vacíos y se regeneran o se vuelven a tipear.
:::

### 5. Revisar y enviar

Click en **"Crear solicitud"**. Si todo es válido:

- La solicitud se crea con `status = pending_review`.
- Recibes un toast verde: "Solicitud creada exitosamente".
- Eres redirigido al detalle de tu solicitud (`/requests/:id`).

> _Captura pendiente: toast de éxito + redirect._

## Resultado esperado

- Una nueva fila en la tabla `license_requests` con tu user ID.
- Visible en `/requests` para Gerencia Comercial.
- **No** visible en tu Dashboard (el Dashboard muestra licencias _completadas_, no solicitudes en proceso).

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Email no válido" | Formato incorrecto en email del comercio | Revisar y corregir. |
| "La identificación ya existe" | Otro comercio ya tiene ese RIF | Verificar con Gerencia Comercial. Posible duplicado. |
| "Contraseña débil" | Menos de 8 caracteres o sin diversidad | Usar mínimo 8 caracteres con letras y números. |
| "Sesión expirada" | JWT venció mientras llenabas el form | Cerrar sesión y volver a entrar. Tus datos quedan en draft (ver siguiente sección). |

## Siguiente

→ [Ver mis solicitudes](./ver-mis-solicitudes.md)
