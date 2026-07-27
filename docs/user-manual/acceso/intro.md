---
sidebar_position: 1
title: Introducción · Acceso y cuenta
---

# Acceso y cuenta

Esta sección cubre todo lo relacionado con **entrar a la aplicación y gestionar tu cuenta**, sin importar tu rol. Aplica a Vendedor, Gerencia Comercial, Gerencia Operaciones y Maintainer por igual.

## Lo que encontrarás aquí

- 📝 [Registrar una cuenta](./registro.md) — crear tu cuenta de administrador y esperar la activación.
- 🔑 [Recuperar tu contraseña](./recuperar-contrasena.md) — pedir un enlace de restablecimiento y elegir una nueva.
- ✉️ [Entrar con enlace mágico](./enlace-magico.md) — iniciar sesión sin contraseña mediante un enlace por correo.

## Formas de entrar

La aplicación ofrece tres maneras de iniciar sesión:

| Método | Cuándo usarlo |
|--------|---------------|
| **Email + contraseña** | El método habitual. Desde la pantalla de inicio de sesión (`/login`). |
| **Enlace mágico** | Cuando no recuerdas tu contraseña pero sí tienes acceso al correo, o prefieres no escribirla. |
| **Restablecer contraseña** | Cuando olvidaste tu contraseña y quieres fijar una nueva. |

## Verificación en dos pasos (MFA)

Si tu rol es **Maintainer**, después de iniciar sesión con cualquiera de los métodos anteriores se te pedirá un **código TOTP** de tu aplicación de autenticación (Google Authenticator, Authy, etc.). Esto es obligatorio — sin completar el segundo factor no podrás acceder al dashboard.

La primera vez que entres como Maintainer verás la pantalla de **configuración de MFA** donde debes escanear un código QR con tu app de autenticación. A partir de ahí, cada login te pedirá el código de 6 dígitos.

> ℹ️ Solo el rol Maintainer requiere MFA. Los demás roles (Vendedor, Gerencia Comercial, Gerencia Operaciones) entran directamente con email + contraseña o enlace mágico.

## Cuenta pendiente de activación

Cuando te registras por primera vez, tu cuenta nace en estado **inactivo**. Hasta que un **Maintainer** la active verás la pantalla **"Cuenta pendiente de activación"** y no podrás operar. Esto es por diseño: el registro está restringido a personal de Vippo y cada cuenta se aprueba manualmente.

Consulta el detalle en [Registrar una cuenta](./registro.md) y el concepto general en la [Visión general del manual](../overview.md).

## Dominio de correo

El registro está restringido a correos corporativos **@vippo.mobi**. (En entornos de prueba también se aceptan correos `@yopmail.com`, pero eso no aplica en producción.)

## Empezar

→ [Registrar una cuenta](./registro.md)
