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
  - Nombre legal del comercio (razón social)
  - RIF (una letra `J/V/G/E/P` + 9 dígitos)
  - Nombre y apellido del representante
  - Email y teléfono (formato `58` + operadora + 7 dígitos)
  - Banco y número de cuenta
  - Permisos API a habilitar (SmartCashier, Vuelto, Cobro, Validación)
  - Credencial API (32 caracteres A-Z / 0-9); Banesco exige dos credenciales

> La contraseña administrativa **no la traes tú**: el formulario la autogenera al abrir y puedes regenerarla con un botón.

## Pasos

### 1. Abrir el formulario

Click en **"Solicitar licencia"** en el menú lateral (ops/maintainer ven el label **"Nueva licencia"**), o navega a `/licenses/new`.

> _Captura pendiente: pantalla del menú lateral con la opción Solicitar licencia destacada._

### 2. Completar la sección "Información del negocio" + "Contacto"

| Campo (label real en UI) | Ejemplo | Notas |
|-------|---------|-------|
| Nombre legal | "NEGOCIO C.A." | Razón social. Letras, números, espacios y `- ' . , &`. |
| RIF | "J123456789" | Una letra (J,V,G,E,P) + 9 dígitos. |
| Nombre | "Juan" | Persona contacto. |
| Apellido | "Pérez" | |
| Email | "contacto@negocio.com" | Formato email válido. |
| Teléfono | "584141234567" | Formato `58` + operadora (424/414/412/422/416/426) + 7 dígitos. |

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
| Admin password | Autogenerada al abrir el form (mínimo 8 caracteres). La usará el comercio para entrar a su panel. Botón "Regenerar password" la sustituye. El hint en UI dice "Generado automáticamente — guárdalo". |
| Permiso "SmartCashier" | API principal POS. Inicia **desactivado** — actívalo si aplica. |
| Permiso "Vuelto" | Cambio de divisas. Inicia desactivado. |
| Permiso "Cobro" | Cobros directos. Inicia desactivado. |
| Permiso "Validación" | Validación de transacciones. Inicia desactivado. |

> Los cuatro permisos arrancan sin marcar; selecciona los que aplican antes de enviar.

#### Credenciales según el banco

El formulario observa el banco seleccionado y muestra los campos de credencial correspondientes:

- **Banesco (0134)**: la afiliación de "transferencia inmediata" exige **dos** credenciales con nombres fijos. El formulario pide **API Key 1 (`change`)** y **API Key 2 (`validate`)**. Ambas son obligatorias y deben tener exactamente 32 caracteres en mayúsculas/dígitos (`^[A-Z0-9]{32}$`). Los nombres `change` y `validate` los envía el cliente automáticamente como `credential_name_1` / `credential_name_2` — no aparecen como inputs en la UI.
- **Otros bancos** (0102 Banco de Venezuela, 0114 Bancaribe, 0138 Banco Plaza): solo se muestra **API Key inicial** (`credential_apikey`). Los campos `credential_name_1`, `credential_apikey_2` y `credential_name_2` se envían vacíos.

:::warning Sensibles
La contraseña administrativa y las API keys **no se guardan en borradores** (`license_request_drafts.payload`) ni en `sessionStorage`. Al volver a abrir un borrador, esos campos quedan vacíos y se regeneran o se vuelven a tipear.
:::

### 5. Revisar y enviar

Click en **"Enviar solicitud"** (ese es el label real del botón para vendedor; ops/maintainer ven **"Crear licencia"** porque ejecutan bypass directo). Si todo es válido:

- La solicitud se crea con `status = pending_review`.
- Recibes un toast verde: **"Solicitud enviada — pendiente de revisión"**.
- Eres redirigido al **Dashboard** (`/dashboard`). **No** te redirige al detalle de la solicitud — guarda tú la referencia si necesitas el link.

> _Captura pendiente: toast de éxito + redirect al Dashboard._

## Resultado esperado

- Una nueva fila en la tabla `license_requests` con tu user ID.
- Visible en `/requests` para Gerencia Comercial.
- **No** visible en tu Dashboard como licencia completada (el Dashboard muestra licencias activas/suspendidas y, para roles con acceso global, también las solicitudes de creación pendientes).

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Email no válido" | Formato incorrecto en email del comercio | Revisar y corregir. |
| "La identificación ya existe" | Otro comercio ya tiene ese RIF | Verificar con Gerencia Comercial. Posible duplicado. |
| "Contraseña débil" | Menos de 8 caracteres o sin diversidad | Usar mínimo 8 caracteres con letras y números. |
| "Sesión expirada" | JWT venció mientras llenabas el form | Cerrar sesión y volver a entrar. Tus datos quedan en draft (ver siguiente sección). |

## Siguiente

→ [Ver mis solicitudes](./ver-mis-solicitudes.md)
