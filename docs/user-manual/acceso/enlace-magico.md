---
sidebar_position: 4
title: Entrar con enlace mágico
---

# Entrar con enlace mágico

## Objetivo

Iniciar sesión **sin escribir tu contraseña**. La aplicación te envía un enlace por correo; al abrirlo, quedas dentro.

## Pre-requisitos

- Tener acceso al correo asociado a tu cuenta.

## Pasos

### 1. Abrir "Entrar con magic link"

Desde la pantalla de inicio de sesión, click en **"Entrar con magic link"**, o navega a `/magic-link`.

> _Captura pendiente: formulario "Entrar con magic link"._

### 2. Ingresar tu email y enviar

Escribe el email de tu cuenta y click en **"Enviar enlace"**.

Por seguridad, siempre verás el mismo mensaje **exista o no** la cuenta:

> "Si el email existe, recibirás un enlace de acceso en unos minutos. El enlace expira a los 15 minutos."

### 3. Abrir el enlace del correo

Revisa tu correo y haz click en el enlace. Te llevará a una pantalla de verificación.

:::warning
El enlace **expira a los 15 minutos** y solo sirve **una vez**. Si tarda más de eso, pide uno nuevo.
:::

### 4. Verificación automática

La pantalla muestra **"Verificando enlace…"** y luego **"Iniciando sesión…"** mientras establece tu sesión.

- Si es válido, verás el toast **"Sesión iniciada"** y serás redirigido al **Dashboard**.
- Si expiró o ya se usó, verás **"Enlace inválido"** con un botón **"Solicitar nuevo enlace"** para volver a pedir uno.

## Resultado esperado

- Sesión iniciada sin haber escrito contraseña.
- Redirección automática al Dashboard.

:::note
Iniciar por enlace mágico no cambia tu contraseña ni la elimina; puedes seguir usando email + contraseña cuando quieras. Si tu cuenta aún está **inactiva**, entrarás pero verás la pantalla "Cuenta pendiente de activación" igual que con cualquier otro método.
:::

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Enlace inválido" / "El enlace expiró o ya fue utilizado" | Pasaron más de 15 min o ya se usó | Click en "Solicitar nuevo enlace" y repite. |
| "Error al enviar el correo" | Fallo de red al pedir el enlace | Reintenta en unos momentos. |
| No llega el correo | Filtro de spam o email distinto al registrado | Revisa spam; verifica que sea el correo de tu cuenta. |

## Relacionado

- [Recuperar tu contraseña](./recuperar-contrasena.md)
- [Registrar una cuenta](./registro.md)
