---
sidebar_position: 5
title: FAQ · Vendedor
---

# Preguntas frecuentes — Vendedor

### "Mi solicitud lleva días en `pending_review`, ¿qué hago?"

Contacta a Gerencia Comercial. Solo ellos pueden moverla.

### "Necesito cambiar un dato de una solicitud ya enviada"

No se puede editar una solicitud existente. Pide a Gerencia Comercial que la rechace y crea una nueva con los datos corregidos.

### "Crear solicitud me da error 'Identificación ya existe'"

El RIF/Cédula del comercio ya está registrado. Posibles razones:

- Otro vendedor ya creó esa licencia → contactar Gerencia para verificar.
- Tú mismo creaste un comercio con ese ID antes (revisa tus solicitudes anteriores).

### "Mi cuenta dice 'Pendiente de activación'"

Tu signup fue exitoso pero un Maintainer aún no activa tu cuenta. Espera o contacta al equipo. Mientras tanto no puedes operar.

### "Cerré sesión y perdí mi formulario"

- El **scratch** del form (lo que llevas escrito) sí se persiste por tab vía sessionStorage. Si cierras el tab se pierde.
- Para no perderlo, usa **"Guardar borrador"** antes de cerrar.

### "Veo 'Sesión expirada' al enviar"

El JWT de Supabase venció. Cerrar sesión, entrar de nuevo y reenviar.

### "El Dashboard está vacío después de varias solicitudes"

El Dashboard solo muestra licencias **completadas**. Tus solicitudes en `pending_*` no aparecen ahí — solo en `/requests/<id>` (con link directo).

### "¿Puedo ver las solicitudes de otros vendedores?"

No. Por privacidad y por RLS de Postgres, solo ves las tuyas. Si necesitas info de otra solicitud, pídela a Gerencia.

### "¿Puedo suspender una licencia que yo creé?"

No. La suspensión es un trámite que solo puede iniciar Gerencia Operaciones o Maintainer.

### "¿Puedo cambiar mi contraseña?"

Sí, tú mismo puedes hacerlo sin pedir ayuda. Desde la pantalla de inicio de sesión, click en **"¿Olvidaste tu contraseña?"**, ingresa tu email y sigue el enlace que llega a tu correo para elegir una nueva contraseña. Ver la guía completa en [Recuperar contraseña](../acceso/recuperar-contrasena.md). Si no tienes acceso a tu correo, como respaldo un Maintainer también puede resetearla desde la sección "Usuarios".
