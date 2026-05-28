---
sidebar_position: 2
title: Registrar una cuenta
---

# Registrar una cuenta

## Objetivo

Crear tu cuenta de administrador en la aplicación. El registro está **restringido a personal de Vippo** y, una vez creada, la cuenta queda pendiente de activación por un Maintainer.

## Pre-requisitos

- Un correo corporativo **@vippo.mobi**. (En entornos de prueba también se acepta `@yopmail.com`.)
- Una contraseña de al menos 8 caracteres (máximo 128).

## Pasos

### 1. Abrir el registro

Desde la pantalla de inicio de sesión, click en **"Crear cuenta"** / **"¿No tienes cuenta?"**, o navega a `/signup`.

> _Captura pendiente: formulario "Crear cuenta de admin"._

### 2. Completar el formulario

| Campo | Notas |
|-------|-------|
| **Nombre** | Tu nombre. Mínimo 2 caracteres. |
| **Email corporativo** | Debe terminar en `@vippo.mobi`. Si usas otro dominio verás un aviso para solicitar un correo a Gerencia de Tecnología. |
| **Contraseña** | Mínimo 8 caracteres, máximo 128. |
| **Confirmar contraseña** | Debe coincidir exactamente con la anterior. |

:::tip Generar una contraseña fuerte
Junto al campo de contraseña tienes el botón **"Generar"**. Crea una contraseña aleatoria de 16 caracteres, la coloca en ambos campos y la **copia al portapapeles** (verás el toast "Contraseña generada y copiada"). Guárdala en tu gestor de contraseñas antes de continuar.
:::

> El botón **"Ver" / "Ocultar"** dentro del campo te permite revisar lo que escribiste. Tu nombre y email se conservan mientras llenas el formulario (por si recargas), pero **la contraseña nunca se guarda**.

### 3. Crear la cuenta

Click en **"Crear cuenta"**. Si todo es válido:

- Verás el toast **"Cuenta creada. Pendiente de activación por un administrador."**
- Serás llevado al Dashboard, pero como tu cuenta nace **inactiva**, verás la pantalla **"Cuenta pendiente de activación"**.

### 4. Esperar la activación

Un **Maintainer** debe activar tu cuenta desde la sección "Usuarios". Hasta entonces no podrás operar.

:::warning
No podrás usar la aplicación hasta que un Maintainer cambie tu estado a **activo** y te asigne un **rol**. Si llevas tiempo esperando, contacta a un Maintainer de tu organización.
:::

## Resultado esperado

- Una nueva cuenta con estado **inactivo** y a la espera de rol/activación.
- La pantalla "Cuenta pendiente de activación" mientras tanto.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Email inválido" | Formato de correo incorrecto | Revisa el correo. |
| "Solicita un correo @vippo.mobi a Gerencia de Tecnología" | El dominio no está permitido | Usa tu correo corporativo @vippo.mobi. |
| "Mínimo 8 caracteres" | Contraseña muy corta | Usa al menos 8 caracteres (o el botón Generar). |
| "Las contraseñas no coinciden" | Confirmación distinta | Verifica que ambas sean iguales. |
| "Error al crear cuenta" | El correo ya está registrado u otro fallo | Si ya tienes cuenta, ve a iniciar sesión o a recuperar contraseña. |

## Relacionado

- [Recuperar tu contraseña](./recuperar-contrasena.md)
- [Entrar con enlace mágico](./enlace-magico.md)

## Siguiente

→ [Recuperar tu contraseña](./recuperar-contrasena.md)
