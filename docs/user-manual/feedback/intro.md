---
sidebar_position: 1
title: Introducción · Feedback
---

# Centro de Feedback

El botón flotante con ícono de globo de diálogo que ves en la esquina de la pantalla (puedes arrastrarlo a otra posición; doble clic lo devuelve a su lugar) está disponible para **los cuatro roles** — Vendedor, Gerencia Comercial, Gerencia Operaciones y Maintainer. Sirve para reportar errores, pedir mejoras o simplemente dejar una sugerencia sin salir de la pantalla en la que estás.

## Enviar feedback

1. Click en el botón flotante.
2. Elige la **aplicación** de origen (Dashboard, SmartCashier u Otra) y el **tipo**:

   | Tipo | Cuándo usarlo |
   |------|---------------|
   | Error / Bug | Algo está roto o no funciona como debería. |
   | Mejora UI/UX | La función opera bien, pero el flujo es confuso o requiere demasiados clics. |
   | Nueva Funcionalidad | Peticiones de herramientas o integraciones que la plataforma aún no tiene. |
   | Rendimiento | Quejas sobre latencia, cargas lentas o alto consumo de recursos. |
   | Duda / Soporte | No sabes cómo completar una tarea y necesitas ayuda. |
   | Lógica de Negocio | El sistema funciona, pero el resultado no coincide con las reglas del negocio. |
   | Feedback Positivo | Quieres reconocer algo que te gustó. |

   Al elegir el tipo verás una breve descripción y ejemplos para ayudarte a redactar mejor.
3. Escribe una descripción clara del problema o sugerencia.
4. Opcionalmente arrastra o selecciona una **captura de pantalla** (JPG, PNG o WebP, máximo 5 MB) que ilustre el caso.
5. Click en **"Enviar"**.

> El feedback de tipo **Feedback Positivo** se registra automáticamente como **Resuelto** — es solo un reconocimiento, no entra al flujo de análisis.

## Seguimiento de tus envíos

En el menú lateral, la sección **"Feedback"** (`/feedback`) abre el **Centro de Feedback**, con dos vistas intercambiables:

- **Kanban** — columnas por estado, para ver el progreso de un vistazo.
- **Lista** — vista tabular, útil para revisar muchos envíos.

Puedes filtrar por tipo con el selector superior. Solo Maintainer ve el feedback de **todos** los usuarios; el resto de roles solo ve **sus propios envíos** (control de acceso a nivel de base de datos). Arrastrar una tarjeta a otra columna para cambiar su estado es una acción exclusiva de Maintainer — como usuario solo consultas el estado, no lo modificas.

Al hacer click en una tarjeta o fila se abre el detalle con la descripción completa, tu captura de pantalla, y — una vez que el equipo lo procese — las notas de análisis y de resolución.

### Estados por los que pasa tu feedback

| Estado | Significado |
|--------|--------------|
| En Análisis | El equipo aún no evaluó si es factible. |
| Pendiente | Ya se evaluó como factible y espera ser tomado. |
| En Progreso | Se está trabajando. |
| Resuelto | Completado. |
| Rechazado | Se evaluó como no factible; verás el motivo en las notas de análisis. |

> Los tipos **Duda / Soporte** solo pasan por "En Análisis" → "Resuelto" (flujo simplificado, sin las etapas intermedias). **Feedback Positivo** aparece directo en "Resuelto".

### Subtareas de desarrollo

Para los tipos con flujo completo (Error, Mejora, Nueva Funcionalidad, Rendimiento, Lógica de Negocio) el equipo puede desglosar el trabajo en subtareas por categoría (Planificación, Desarrollo, Pruebas, Pase a Producción) con una barra de progreso. Este desglose es una herramienta de gestión interna del Maintainer — no aparece en el detalle cuando tú lo consultas. Para enterarte del avance, revisa el **estado** de tu feedback o espera la **notificación** cuando cambie.

## Notificaciones

El ícono de campana en la barra superior te avisa cuando:

- Tu feedback pasa a **Resuelto**.
- Tu feedback es marcado como **Rechazado** (no factible).
- El estado de tu feedback cambia (p. ej. de "Pendiente" a "En Progreso").

Un punto rojo con el número de notificaciones sin leer aparece sobre la campana. Click para desplegar la lista (separada en "Nuevas" y "Leídas") y click en una notificación para ver el detalle. También puedes usar **"Marcar todas como leídas"**.

## Mensajes del equipo (broadcast)

Un Maintainer puede enviarte un mensaje directo (a ti, a tu rol, o a todos los usuarios) — por ejemplo para avisar un mantenimiento programado o una nueva funcionalidad. Estos mensajes llegan a la misma campana de notificaciones, con un ícono distinto (de difusión) y, si el Maintainer incluyó un enlace, un botón para ir directo a la pantalla relevante. Para el detalle de cómo el Maintainer compone y envía estos mensajes, consulta el [manual del Maintainer](../mantenedor/intro.md).

## Siguiente

→ [Preguntas frecuentes sobre Feedback](./faq.md)
