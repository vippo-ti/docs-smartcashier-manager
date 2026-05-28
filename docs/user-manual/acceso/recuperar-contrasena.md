---
sidebar_position: 3
title: Recuperar tu contraseña
---

# Recuperar tu contraseña

## Objetivo

Restablecer tu contraseña cuando la olvidaste. El proceso tiene dos partes: **pedir un enlace** por correo y luego **elegir una nueva contraseña** desde ese enlace.

## Pre-requisitos

- Tener acceso al correo asociado a tu cuenta.

## Parte 1 — Pedir el enlace

### 1. Abrir "Restablecer contraseña"

Desde la pantalla de inicio de sesión, click en **"¿Olvidaste tu contraseña?"**, o navega a `/forgot-password`.

> _Captura pendiente: formulario "Restablecer contraseña"._

### 2. Ingresar tu email y enviar

Escribe el email de tu cuenta y click en **"Enviar enlace"**.

Por seguridad, siempre verás el mismo mensaje **exista o no** la cuenta:

> "Si el email existe, recibirás un correo con instrucciones en unos minutos."

Esto evita revelar qué correos están registrados.

### 3. Revisar tu correo

Abre el correo y haz click en el enlace de restablecimiento. Te llevará a la pantalla de **Nueva contraseña** (`/reset-password`).

:::tip
Si no ves el correo, revisa la carpeta de spam. El enlace se invalida después de usarse o al expirar — si llega tarde, simplemente pide uno nuevo.
:::

## Parte 2 — Elegir la nueva contraseña

### 4. Verificación del enlace

Al abrir el enlace, la pantalla muestra **"Verificando enlace…"** mientras valida el token de recuperación.

- Si es válido, aparece el formulario de nueva contraseña.
- Si expiró o ya se usó, verás **"Enlace inválido"** con un botón **"Solicitar nuevo enlace"** para reiniciar el proceso.

### 5. Fijar la contraseña

| Campo | Notas |
|-------|-------|
| **Contraseña** | Al menos 8 caracteres (máximo 128). El ícono de ojo permite mostrar/ocultar. |
| **Confirmar contraseña** | Debe coincidir con la anterior. |

Click en **"Guardar contraseña"**. Si todo es válido:

- Verás el toast **"Contraseña actualizada"**.
- Quedas con sesión iniciada y, tras un instante, eres redirigido al **Dashboard**.

## Resultado esperado

- Tu contraseña queda actualizada y la anterior deja de funcionar.
- Sesión iniciada automáticamente.

## Errores comunes

| Mensaje | Causa | Solución |
|---------|-------|----------|
| "Enlace inválido" / "El enlace expiró o ya fue utilizado" | Token vencido o reutilizado | Click en "Solicitar nuevo enlace" y repite el proceso. |
| "Mínimo 8 caracteres" | Contraseña muy corta | Usa al menos 8 caracteres. |
| "Las contraseñas no coinciden" | Confirmación distinta | Verifica que ambos campos sean iguales. |
| "No se pudo actualizar la contraseña" | Fallo al guardar | Reintenta; si persiste, pide un enlace nuevo. |

:::note
Este flujo de auto-servicio reemplaza el reset manual que antes solo podía hacer un Maintainer. Un Maintainer **todavía** puede resetear la contraseña de cualquier usuario desde la sección "Usuarios" cuando haga falta.
:::

## Siguiente

→ [Entrar con enlace mágico](./enlace-magico.md)
