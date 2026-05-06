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
  - Permisos API a habilitar (Smart, Change, Charge, Validate)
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
| Contraseña administrativa | Mínimo 8 caracteres. La usará el comercio para entrar a su panel. |
| Permiso "Smart" | Activado por default. Permite uso del API Smart. |
| Permiso "Change" | Opcional. |
| Permiso "Charge" | Opcional. |
| Permiso "Validate" | Opcional. |
| Nombre credencial 1 | Etiqueta descriptiva (ej. "Caja principal"). |
| API key credencial 1 | Si el comercio ya tiene una credencial existente. |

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
