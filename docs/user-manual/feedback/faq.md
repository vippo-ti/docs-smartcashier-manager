---
sidebar_position: 2
title: FAQ · Feedback
---

# Preguntas frecuentes — Feedback

### "¿Quién puede usar el botón de feedback?"

Cualquier usuario con sesión iniciada, sin importar el rol — Vendedor, Gerencia Comercial, Gerencia Operaciones o Maintainer. Es el mismo botón flotante en toda la app.

### "¿Puedo ver el feedback que enviaron otros usuarios?"

No, salvo que seas Maintainer. Por diseño (RLS de Postgres) cada usuario solo ve sus propios envíos en el Centro de Feedback; Maintainer es el único rol que ve todos.

### "Envié un 'Feedback Positivo' pero no veo que nadie lo revise"

Es normal. Ese tipo se auto-resuelve al crearse — es un reconocimiento, no entra al flujo de análisis ni notificación de cambio de estado.

### "¿Por qué no veo la lista de subtareas de mi feedback?"

El desglose de subtareas (Planificación, Desarrollo, Pruebas, Pase a Producción) es una herramienta de seguimiento interna que solo administra y visualiza el Maintainer. Como usuario que reportó el feedback, te enteras del avance por el **estado** general y por las **notificaciones** de cambio de estado, no por el checklist de subtareas.

### "¿Cómo sé si mi feedback fue rechazado?"

Recibirás una notificación en la campana con el mensaje "Tu feedback fue rechazado tras el análisis de factibilidad". Al abrir el detalle del feedback verás también las notas de análisis explicando el motivo.

### "¿Puedo editar o borrar un feedback después de enviarlo?"

No desde la UI. Si necesitas corregir algo, envía un nuevo feedback aclarando el caso.

### "¿Qué son las notificaciones de tipo difusión (broadcast)?"

Son mensajes que un Maintainer envía manualmente — a ti, a tu rol o a todos los usuarios — para avisos generales (mantenimientos, nuevas funciones, etc.). No están ligadas a un feedback tuyo; llegan a la misma campana con un ícono distinto y, si aplica, un enlace directo a la pantalla relevante.

### "Adjunté una captura y no se subió"

Revisa el tamaño (máximo 5 MB) y el formato (JPG, PNG o WebP). La captura es opcional — puedes enviar el feedback sin ella y agregar el detalle en la descripción.

### "Intenté arrastrar mi tarjeta a otra columna del Kanban y me salió error"

Es esperado. Cambiar el estado (arrastrando en el Kanban o desde el detalle) es una acción exclusiva de Maintainer — como usuario solo puedes **consultar** el estado de tu feedback, no modificarlo directamente.
